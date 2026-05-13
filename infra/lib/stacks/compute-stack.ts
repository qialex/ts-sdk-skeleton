import * as cdk      from 'aws-cdk-lib';
import * as ec2      from 'aws-cdk-lib/aws-ec2';
import * as ecr      from 'aws-cdk-lib/aws-ecr';
import * as ecs      from 'aws-cdk-lib/aws-ecs';
import * as elbv2    from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as logs     from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import { AppConfig } from '../config';
import { NetworkingStack } from './networking-stack';
import { DataStack }       from './data-stack';
import { SecurityStack }   from './security-stack';

interface Props extends cdk.StackProps {
  config:     AppConfig;
  networking: NetworkingStack;
  data:       DataStack;
  security:   SecurityStack;
}

export class ComputeStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: Props) {
    super(scope, id, props);
    const { config, networking, data, security } = props;
    const prefix  = `${config.projectName}-${config.environment}`;
    const { vpc } = networking;

    // ECR repositories
    const nextRepo = new ecr.Repository(this, 'NextRepo', { repositoryName: `${prefix}/next`, imageScanOnPush: true });
    const apiRepo  = new ecr.Repository(this, 'ApiRepo',  { repositoryName: `${prefix}/api`,  imageScanOnPush: true });

    // ECS cluster
    const cluster = new ecs.Cluster(this, 'Cluster', { vpc, containerInsights: true, clusterName: `${prefix}` });

    // ALB
    const alb = new elbv2.ApplicationLoadBalancer(this, 'Alb', { vpc, internetFacing: true });
    alb.addListener('Http', { port: 80, defaultAction: elbv2.ListenerAction.redirect({ protocol: 'HTTPS', port: '443' }) });
    const httpsListener = alb.addListener('Https', { port: 443, certificates: [networking.certificate] });

    // Next.js Fargate service
    const nextTask = new ecs.FargateTaskDefinition(this, 'NextTask', {
      cpu: 512, memoryLimitMiB: 1024,
      executionRole: security.taskExecutionRole,
      taskRole:      security.taskRole,
    });
    nextTask.addContainer('next', {
      image:        ecs.ContainerImage.fromEcrRepository(nextRepo, process.env.NEXT_IMAGE_TAG ?? 'latest'),
      portMappings: [{ containerPort: 3001 }],
      environment: {
        NODE_ENV:   'production',
        PORT:       '3001',
        AWS_REGION: config.region,
        REDIS_URL:  data.redisEndpoint,
        S3_BUCKET:  data.assetsBucket.bucketName,
        SQS_QUEUE_URL: data.jobsQueue.queueUrl,
      },
      secrets: {
        DATABASE_URL: ecs.Secret.fromSecretsManager(security.dbSecret),
        // JWT_SECRET, ANTHROPIC_API_KEY etc loaded from appSecret at runtime
      },
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'next', logGroup: security.nextLogGroup }),
    });

    const nextService = new ecs.FargateService(this, 'NextService', {
      cluster, taskDefinition: nextTask, desiredCount: 1,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
    });
    httpsListener.addTargets('Next', {
      port: 3001, targets: [nextService],
      healthCheck: { path: '/api/health' },
    });

    // NestJS Fargate service
    const apiTask = new ecs.FargateTaskDefinition(this, 'ApiTask', {
      cpu: 512, memoryLimitMiB: 1024,
      executionRole: security.taskExecutionRole,
      taskRole:      security.taskRole,
    });
    apiTask.addContainer('api', {
      image:       ecs.ContainerImage.fromEcrRepository(apiRepo, process.env.API_IMAGE_TAG ?? 'latest'),
      environment: {
        NODE_ENV:      'production',
        AWS_REGION:    config.region,
        S3_BUCKET:     data.documentsBucket.bucketName,
        SQS_QUEUE_URL: data.jobsQueue.queueUrl,
        REDIS_URL:     data.redisEndpoint,
        SES_FROM_EMAIL:`noreply@${config.domainName}`,
      },
      secrets: { DATABASE_URL: ecs.Secret.fromSecretsManager(security.dbSecret) },
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'api', logGroup: security.apiLogGroup }),
    });
    new ecs.FargateService(this, 'ApiService', {
      cluster, taskDefinition: apiTask, desiredCount: 1,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
    });

    // Outputs
    new cdk.CfnOutput(this, 'AlbDns',     { value: alb.loadBalancerDnsName });
    new cdk.CfnOutput(this, 'NextEcrUrl', { value: nextRepo.repositoryUri });
    new cdk.CfnOutput(this, 'ApiEcrUrl',  { value: apiRepo.repositoryUri });
    new cdk.CfnOutput(this, 'ClusterName',{ value: cluster.clusterName });
  }
}
