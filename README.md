# Sira

**Proof-based career documentation** — AWS Amplify Hackathon 2026/2027

Sira turns scattered career evidence (notes, photos, GitHub activity, AI exports) into a validated knowledge graph of skills and experiences. From that graph, you generate targeted CVs with a live WYSIWYG editor, run job offer diagnostics, and visualize your competency map.

## Tech Stack
- React 18 + TypeScript + Vite
- AWS Amplify Gen 2
- Amazon Cognito (auth)
- AWS AppSync + DynamoDB (API + data)
- Amazon S3 (file storage)
- AWS Textract (OCR)
- AWS Lambda (extraction engine, CV generator)

## AWS Region
All resources deployed to `eu-central-1` (Frankfurt).

## Getting Started

### Prerequisites
- Node.js 18+
- AWS CLI configured with SSO: `aws configure sso`
- Amplify CLI: `npm install -g @aws-amplify/cli`

### Local Development
```bash
npm install
npx ampx sandbox
npm run dev
```

### Deploy
```bash
# Connect your GitHub repo to AWS Amplify Hosting
# in the AWS Console → Amplify → New app → Host web app
```

## Hackathon
- Category: `#workplace-efficiency`
- Deadline: January 15, 2027
