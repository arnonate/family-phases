const fs = require('fs');

// app.json plus what it can't express: the Firebase config Android push
// needs. EAS supplies it as the GOOGLE_SERVICES_JSON file variable; a local
// build uses ./google-services.json if it's there (gitignored). Without
// either, the app still builds, just without Android push.
module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
    ?? (fs.existsSync('./google-services.json') ? './google-services.json' : undefined);
  return { ...config, android: { ...config.android, ...(googleServicesFile && { googleServicesFile }) } };
};
