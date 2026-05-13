# Fintech Platform — Skeleton

## Structure
```
fintech-platform/
├── packages/database/      # Prisma schema — shared by Next.js and NestJS
├── apps/next/              # Next.js — frontend UI + tRPC API + Prisma
│   ├── server/             # tRPC routers (auth, documents, messages)
│   └── app/api/            # Route handlers (upload, stream/SSE, trpc)
├── apps/api/               # NestJS — SQS consumer + document processor
│   └── src/
│       ├── sqs/            # Long-polling SQS consumer
│       ├── processor/      # Orchestrates the processing pipeline
│       ├── embedding/      # PDF extract → chunk → embed → pgvector
│       ├── notification/   # Redis pub/sub + SES email
│       └── storage/        # S3 download
└── infra/                  # AWS CDK stacks
    ├── bin/app.ts          # CDK entry point
    └── lib/stacks/
        ├── networking-stack.ts  # VPC, ACM
        ├── data-stack.ts        # RDS, Redis, S3, SQS, SNS, SES
        ├── security-stack.ts    # IAM, Secrets Manager, CloudWatch
        └── compute-stack.ts     # ECR, ECS Fargate, ALB
```

## Local dev
```bash
docker compose up -d
cp apps/next/.env.example apps/next/.env   # fill in API keys
cp apps/api/.env.example  apps/api/.env
npm install
npm run db:generate
npm run db:migrate
npm run dev
# Next.js → localhost:3001
# NestJS  → localhost:3000
```

## Deploy
```bash
npx cdk bootstrap aws://ACCOUNT_ID/us-east-1   # once per account
npm run infra:deploy
# After first deploy — populate secrets manually:
aws secretsmanager put-secret-value --secret-id fintech-prod/app --secret-string '{"JWT_SECRET":"...","ANTHROPIC_API_KEY":"sk-ant-...","OPENAI_API_KEY":"sk-..."}'
```

## TODO placeholders
- `apps/next/app/page.tsx`                    — replace with real UI
- `apps/next/server/routers/documents.ts`     — embedText() + pgvector query + Anthropic call
- `apps/api/src/embedding/embedding.service.ts` — pdf-parse + real OpenAI embeddings
- `apps/api/src/notification/notification.service.ts` — SES sendEmail
