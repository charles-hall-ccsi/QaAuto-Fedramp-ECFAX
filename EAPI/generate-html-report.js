const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const reportsDir = path.join(__dirname, 'reports', 'mochawesome');
const jsonPath = path.join(reportsDir, 'mochawesome.json');

if (!fs.existsSync(jsonPath)) {
  console.error('No mochawesome.json found in reports/mochawesome/');
  process.exit(1);
}

console.log(`Generating HTML report from: ${jsonPath}`);

try {
  execSync(
    `npx marge "${jsonPath}" -f mochawesome -o "${reportsDir}" --no-showSkipped`,
    { stdio: 'inherit' }
  );
  console.log('HTML report generated successfully.');
} catch (error) {
  console.error('Failed to generate HTML report:', error.message);
  process.exit(1);
}
