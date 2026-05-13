import * as cdk       from 'aws-cdk-lib';
import * as iam       from 'aws-cdk-lib/aws-iam';
import * as sm        from 'aws-cdk-lib/aws-secretsmanager';
import * as logs      from 'aws-cdk-lib/aws-logs';
import { Construct }  from 'constructs';
import { AppConfig }  from '../config';
import { DataStack }  from './data-stack';

interface Props extends cdk.StackProps { config: AppConfig; data: DataStack; }

export class SecurityStack extends cdk.Stack {
  readonly taskExecutionRole: iam.Role;
  readonly taskRole:          iam.Role;
  readonly dbSecret:          sm.Secret;
  readonly appSecret:         sm.Secret;
  readonly nextLogGroup:      logs.LogGroup;
  readonly apiLogGroup:       logs.LogGroup;

  constructor(scope: Construct, id: string, props: Props) {
    super(scope, id, props);
    const { config, data } = props;
    const prefix = `${config.projectName}-${config.environment}`;

    // Secrets
    this.dbSecret  = new sm.Secret(this, 'DbSecret',  { secretName: `${prefix}/db-url`,  description: 'DATABASE_URL' });
    this.appSecret = new sm.Secret(this, 'AppSecret', { secretName: `${prefix}/app`,     description: 'JWT_SECRET, API keys — populate manually after first deploy' });

    // ECS task execution role — pulls ECR images, reads secrets, writes logs
    this.taskExecutionRole = new iam.Role(this, 'TaskExecutionRole', {
      assumedBy:  new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      managedPolicies: [iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy')],
    });
    this.dbSecret.grantRead(this.taskExecutionRole);
    this.appSecret.grantRead(this.taskExecutionRole);

    // ECS task role — app permissions at runtime
    this.taskRole = new iam.Role(this, 'TaskRole', { assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com') });
    data.assetsBucket.grantReadWrite(this.taskRole);
    data.documentsBucket.grantReadWrite(this.taskRole);
    data.jobsQueue.grantSendMessages(this.taskRole);
    data.jobsQueue.grantConsumeMessages(this.taskRole);
    this.taskRole.addToPrincipalPolicy(new iam.PolicyStatement({
      actions:   ['ses:SendEmail', 'ses:SendRawEmail'],
      resources: ['*'],
    }));

    // CloudWatch log groups
    this.nextLogGroup = new logs.LogGroup(this, 'NextLogs', { logGroupName: `/ecs/${prefix}/next`, retention: logs.RetentionDays.ONE_MONTH });
    this.apiLogGroup  = new logs.LogGroup(this, 'ApiLogs',  { logGroupName: `/ecs/${prefix}/api`,  retention: logs.RetentionDays.ONE_MONTH });
  }
}
