# Set up Google login

Connects Google to the Cognito pool `house-customers`. You do it once.

Never put the Google client secret in chat, code or git.

## 1. Google Cloud: describe the app

1. Open https://console.cloud.google.com/auth/overview with the Google account that should own the
   login. Create a project called `House of AB`, or pick the one you have.
2. Choose **Get started** and fill in:
   - App name: `House of AB`
   - Support email: yours. Customers can see it.
   - Audience: **External**
   - Contact email: yours
3. Under **Branding**, add the authorised domain `amazoncognito.com`. Don't add a logo yet, because
   Google then has to review the app.
4. Under **Data access**, add these three scopes and save: `openid`, `.../auth/userinfo.email`,
   `.../auth/userinfo.profile`.

## 2. Google Cloud: create the client

1. Under **Clients**, choose **Create client**.
2. Application type: **Web application**. Name: `Cognito`.
3. Authorised JavaScript origins:

   ```
   https://house-of-ab.auth.ap-south-1.amazoncognito.com
   ```

4. Authorised redirect URIs:

   ```
   https://house-of-ab.auth.ap-south-1.amazoncognito.com/oauth2/idpresponse
   ```

5. Create it. Keep the window open, or save the client ID and secret in your password manager. Google
   shows the secret only once.

## 3. AWS: add the Google client

1. Open CloudFormation in the AWS console, in the **Mumbai (ap-south-1)** region.
2. Open the stack `house-google-login` and choose to update it.
3. Keep the existing template.
4. Fill in `GoogleClientId` and `GoogleClientSecret`. Leave `DomainPrefix` as `house-of-ab`.
5. Continue to the end and submit. Wait for `UPDATE_COMPLETE`.

The stack's outputs then show `WebClientId`.

## Later changes

- When you update the stack again, keep the existing value of `GoogleClientSecret`. Leaving either
  Google value empty removes Google login.
- Google can take from 5 minutes to a few hours to apply changed addresses.
- Before going live, check under **Audience** that the app is published, not in testing.

## Settings for the bff

Set these in `bff/.env` for your computer, and in the `house-bff` project on Vercel for the live site.
Restart or redeploy the bff afterwards.

| Name | Where to find it |
|---|---|
| `COGNITO_DOMAIN` | The stack's output `LoginAddress` |
| `COGNITO_CLIENT_ID` | The stack's output `WebClientId` |
| `COGNITO_CLIENT_SECRET` | Cognito, pool `house-customers`, app client `house-web`, client secret |
