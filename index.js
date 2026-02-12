const fs = require("fs");
const readline = require("readline");
const { google } = require("googleapis");

const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];
const TOKEN_PATH = "token.json";

// Load credentials
const credentials = JSON.parse(fs.readFileSync("credentials.json"));
const { client_secret, client_id, redirect_uris } =
  credentials.installed;

const oAuth2Client = new google.auth.OAuth2(
  client_id,
  client_secret,
  redirect_uris[0]
);

// Check if token exists
if (fs.existsSync(TOKEN_PATH)) {
  const token = JSON.parse(fs.readFileSync(TOKEN_PATH));
  oAuth2Client.setCredentials(token);
  getOTP();
} else {
  getAccessToken();
}

// Get new token
function getAccessToken() {
  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
  });

  console.log("Authorize this app by visiting this url:\n", authUrl);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  rl.question("Enter the code from that page here: ", (code) => {
    rl.close();
    oAuth2Client.getToken(code, (err, token) => {
      if (err) return console.error("Error retrieving token", err);
      oAuth2Client.setCredentials(token);
      fs.writeFileSync(TOKEN_PATH, JSON.stringify(token));
      console.log("Token stored to", TOKEN_PATH);
      getOTP();
    });
  });
}

// Fetch latest OTP
async function getOTP() {
  const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

  const res = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread newer_than:5m",
    maxResults: 5,
  });

  if (!res.data.messages) {
    console.log("No new messages found.");
    return;
  }

  const msg = await gmail.users.messages.get({
    userId: "me",
    id: res.data.messages[0].id,
  });

  const snippet = msg.data.snippet;

  const otpMatch = snippet.match(/\b\d{4,8}\b/);

  if (otpMatch) {
    console.log("OTP Found:", otpMatch[0]);
  } else {
    console.log("No OTP found in latest email.");
  }
}
