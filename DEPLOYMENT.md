# Deployment Guide

This guide walks through deploying Sira to AWS Amplify Hosting with continuous delivery from GitHub.

## Prerequisites

- An AWS account with sufficient permissions to create Amplify apps and IAM roles
- The source code pushed to a GitHub repository
- Node.js 20 installed locally (for local builds and testing)
- A GitHub OAuth App to enable the GitHub provider integration (see below)

## Environment Variables

Two variables must be set in the Amplify console before the first build succeeds:

| Variable | Description |
|---|---|
| `VITE_GITHUB_CLIENT_ID` | Client ID of your GitHub OAuth App. The frontend uses this to initiate the GitHub OAuth flow. |
| `CMK_ARN` | ARN of the AWS KMS Customer Managed Key used by the backend for encryption. Injected by Amplify at deploy time — do **not** commit this value. |

See `.env.example` for a local development reference.

## Steps

### 1. Push your code to GitHub

```bash
git add .
git commit -m "chore: initial deployment"
git push origin main
```

### 2. Connect the repository in the Amplify Console

1. Open the [AWS Amplify Console](https://console.aws.amazon.com/amplify/).
2. Choose **Create new app** → **Host your web app**.
3. Select **GitHub** as the source provider and authorise AWS Amplify.
4. Pick the repository and the branch you want to deploy (e.g. `main`).
5. Amplify will detect `amplify.yml` automatically — no additional build settings are needed.

### 3. Set environment variables

1. In the Amplify Console, open your app and go to **Hosting** → **Environment variables**.
2. Add the variables listed in the table above.
3. Save changes. Amplify will use these values on every subsequent build.

### 4. Trigger the first build

Either push a new commit or click **Run build** in the console. Amplify will:

1. Run the backend build phase (`npx ampx pipeline-deploy`) to deploy backend resources.
2. Install frontend dependencies and run `npm run build`.
3. Publish the `dist/` directory.

### 5. Verify the deployment

Once the build status shows **Succeed**:

- Click the generated Amplify HTTPS URL (e.g. `https://main.xxxxxxxxxx.amplifyapp.com`).
- Confirm the app loads over HTTPS.
- Test sign-in and the GitHub OAuth flow to ensure the environment variables are wired correctly.

## Continuous Delivery

After the initial setup every push to the connected branch triggers a new build automatically. No manual steps are required.

## Creating a GitHub OAuth App

1. Go to **GitHub** → **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App**.
2. Set **Homepage URL** to your Amplify HTTPS URL.
3. Set **Authorization callback URL** to `https://<your-amplify-domain>/oauth/callback`.
4. Copy the **Client ID** and paste it into the `VITE_GITHUB_CLIENT_ID` environment variable in the Amplify Console.
5. Generate a **Client Secret** and store it securely (it is used by the backend Lambda, not the frontend).
