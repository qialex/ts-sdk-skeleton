#!/usr/bin/env node
import 'reflect-metadata';
import * as cdk from 'aws-cdk-lib';
import { config }          from '../lib/config';
import { NetworkingStack } from '../lib/stacks/networking-stack';
import { DataStack }       from '../lib/stacks/data-stack';
import { SecurityStack }   from '../lib/stacks/security-stack';
import { ComputeStack }    from '../lib/stacks/compute-stack';

const app    = new cdk.App();
const env    = { account: process.env.CDK_DEFAULT_ACCOUNT, region: config.region };
const prefix = `${config.projectName}-${config.environment}`;

const networking = new NetworkingStack(app, `${prefix}-networking`, { env, config });
const data       = new DataStack(app,       `${prefix}-data`,       { env, config, vpc: networking.vpc });
const security   = new SecurityStack(app,   `${prefix}-security`,   { env, config, data });
                   new ComputeStack(app,    `${prefix}-compute`,    { env, config, networking, data, security });

app.synth();
