export interface AppConfig {
  projectName: string;
  environment: string;
  region:      string;
  domainName:  string;
}
export const config: AppConfig = {
  projectName: process.env.PROJECT_NAME ?? 'fintech',
  environment: process.env.ENVIRONMENT   ?? 'prod',
  region:      process.env.AWS_REGION    ?? 'us-east-1',
  domainName:  process.env.DOMAIN_NAME   ?? 'example.com',
};
