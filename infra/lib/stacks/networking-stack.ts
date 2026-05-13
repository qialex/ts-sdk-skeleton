import * as cdk from 'aws-cdk-lib';
import * as ec2  from 'aws-cdk-lib/aws-ec2';
import * as acm  from 'aws-cdk-lib/aws-certificatemanager';
import { Construct } from 'constructs';
import { AppConfig } from '../config';

interface Props extends cdk.StackProps { config: AppConfig; }

export class NetworkingStack extends cdk.Stack {
  readonly vpc: ec2.Vpc;
  readonly certificate: acm.Certificate;

  constructor(scope: Construct, id: string, props: Props) {
    super(scope, id, props);

    this.vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      subnetConfiguration: [
        { name: 'public',  subnetType: ec2.SubnetType.PUBLIC,           cidrMask: 24 },
        { name: 'private', subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
        { name: 'db',      subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });

    // TODO: add Route53 hosted zone lookup
    this.certificate = new acm.Certificate(this, 'Cert', {
      domainName:              props.config.domainName,
      subjectAlternativeNames: [`*.${props.config.domainName}`],
      validation:              acm.CertificateValidation.fromDns(),
    });
  }
}
