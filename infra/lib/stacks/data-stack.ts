import * as cdk      from 'aws-cdk-lib';
import * as ec2      from 'aws-cdk-lib/aws-ec2';
import * as rds      from 'aws-cdk-lib/aws-rds';
import * as cache    from 'aws-cdk-lib/aws-elasticache';
import * as s3       from 'aws-cdk-lib/aws-s3';
import * as sqs      from 'aws-cdk-lib/aws-sqs';
import * as sns      from 'aws-cdk-lib/aws-sns';
import * as ses      from 'aws-cdk-lib/aws-ses';
import { Construct } from 'constructs';
import { AppConfig } from '../config';

interface Props extends cdk.StackProps { config: AppConfig; vpc: ec2.Vpc; }

export class DataStack extends cdk.Stack {
  readonly db:              rds.DatabaseInstance;
  readonly redisEndpoint:   string;
  readonly assetsBucket:    s3.Bucket;
  readonly documentsBucket: s3.Bucket;
  readonly jobsQueue:       sqs.Queue;
  readonly alertsTopic:     sns.Topic;

  constructor(scope: Construct, id: string, props: Props) {
    super(scope, id, props);
    const { config, vpc } = props;
    const prefix = `${config.projectName}-${config.environment}`;

    // RDS PostgreSQL with pgvector
    this.db = new rds.DatabaseInstance(this, 'Db', {
      engine:        rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_16 }),
      instanceType:  ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MEDIUM),
      vpc,
      vpcSubnets:    { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      databaseName:  config.projectName,
      deletionProtection: true,
      storageEncrypted:   true,
      // pgvector enabled via migration: CREATE EXTENSION vector;
    });

    // ElastiCache Redis
    const redisSubnetGroup = new cache.CfnSubnetGroup(this, 'RedisSubnetGroup', {
      description: 'Redis subnet group',
      subnetIds:   vpc.selectSubnets({ subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }).subnetIds,
    });
    const redis = new cache.CfnReplicationGroup(this, 'Redis', {
      replicationGroupDescription: `${prefix} redis`,
      cacheNodeType:               'cache.t4g.small',
      numCacheClusters:            1,
      cacheSubnetGroupName:        redisSubnetGroup.ref,
      atRestEncryptionEnabled:     true,
    });
    this.redisEndpoint = `redis://${redis.attrPrimaryEndPointAddress}:${redis.attrPrimaryEndPointPort}`;

    // S3
    this.assetsBucket    = new s3.Bucket(this, 'Assets',    { bucketName: `${prefix}-assets`,    encryption: s3.BucketEncryption.S3_MANAGED, blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL });
    this.documentsBucket = new s3.Bucket(this, 'Documents', { bucketName: `${prefix}-documents`, encryption: s3.BucketEncryption.S3_MANAGED, blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL });

    // SQS jobs queue + DLQ
    const dlq = new sqs.Queue(this, 'JobsDlq', { retentionPeriod: cdk.Duration.days(14) });
    this.jobsQueue = new sqs.Queue(this, 'Jobs', {
      visibilityTimeout: cdk.Duration.hours(1),
      deadLetterQueue:   { queue: dlq, maxReceiveCount: 3 },
    });

    // SNS alerts
    this.alertsTopic = new sns.Topic(this, 'Alerts', { topicName: `${prefix}-alerts` });

    // SES domain identity
    new ses.EmailIdentity(this, 'SesIdentity', { identity: ses.Identity.domain(config.domainName) });
  }
}
