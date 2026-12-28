import type { PostAuthenticationTriggerHandler } from 'aws-lambda'

export const handler: PostAuthenticationTriggerHandler = async (event) => {
  const logEntry = {
    eventType: 'PostAuthentication',
    userId: event.userName,          // Cognito UUID — not PII
    triggerSource: event.triggerSource,
    timestamp: new Date().toISOString(),
    success: true,
  }
  // Structured JSON to stdout → CloudWatch Logs
  console.log(JSON.stringify(logEntry))
  // Return event unmodified — required by Cognito
  return event
}
