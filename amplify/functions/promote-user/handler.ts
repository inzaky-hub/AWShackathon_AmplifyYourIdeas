import { CognitoIdentityProviderClient, AdminAddUserToGroupCommand, ListUsersCommand } from "@aws-sdk/client-cognito-identity-provider";
import type { AppSyncResolverEvent } from "aws-lambda";

const cognito = new CognitoIdentityProviderClient({});
const USER_POOL_ID = process.env.USER_POOL_ID ?? "";

export const handler = async (
  event: AppSyncResolverEvent<{ email: string }, Record<string, unknown>>,
): Promise<boolean> => {
  const { email } = event.arguments;
  if (!email) throw new Error("email is required.");

  const normalizedEmail = email.trim().toLowerCase();
  const result = await cognito.send(new ListUsersCommand({
    UserPoolId: USER_POOL_ID,
    Filter: `email = "${normalizedEmail}"`,
    Limit: 2,
  }));

  const user = result.Users?.find((candidate) =>
    (candidate.Attributes?.find((attribute) => attribute.Name === "email")?.Value ?? "").toLowerCase() === normalizedEmail,
  );
  if (!user?.Username) throw new Error("Utilisateur introuvable.");

  await cognito.send(new AdminAddUserToGroupCommand({
    UserPoolId: USER_POOL_ID,
    Username:   user.Username!,
    GroupName:  "Admin",
  }));

  console.log(`Promoted ${email} to Admin group`);
  return true;
};
