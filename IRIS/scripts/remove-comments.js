#!/usr/bin/env node

/**
 * Script to remove commented code from JavaScript files
 * Preserves:
 * - JSDoc comments
 * - eslint directives
 * - Important inline comments that explain WHY
 * Removes:
 * - Commented out code
 * - TODO comments without context
 * - Old implementation comments
 */

const fs = require('fs');

function shouldKeepComment(line) {
  const trimmed = line.trim();
  
  // Keep eslint directives
  if (trimmed.includes('eslint-disable') || trimmed.includes('eslint-enable')) {
    return true;
  }
  
  // Keep JSDoc comments
  if (trimmed.startsWith('/**') || trimmed.startsWith('*') && !trimmed.startsWith('*/')) {
    return true;
  }
  
  // Keep section headers (comments that are just labels)
  if (trimmed.match(/^\/\/\s*[A-Z][a-z\s]+$/)) {
    return true;
  }
  
  // Remove commented out code (contains common code patterns)
  const codePatterns = [
    /const\s+\w+/,
    /let\s+\w+/,
    /var\s+\w+/,
    /function\s+\w+/,
    /=>/,
    /require\(/,
    /import\s+/,
    /export\s+/,
    /\.\w+\(/,
    /expect\(/,
    /await\s+/,
    /return\s+/,
    /if\s*\(/,
    /for\s*\(/,
    /while\s*\(/,
  ];
  
  for (const pattern of codePatterns) {
    if (trimmed.match(pattern)) {
      return false;
    }
  }
  
  // Keep short explanatory comments
  if (trimmed.length < 80 && !trimmed.includes('(') && !trimmed.includes('{')) {
    return true;
  }
  
  return false;
}

function cleanFile(filePath) {
  console.log(`Processing: ${filePath}`);
  
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const cleaned = [];
  let inMultiLineComment = false;
  let removedCount = 0;
  
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    
    if (trimmed.startsWith('/*') && !trimmed.startsWith('/**')) {
      inMultiLineComment = true;
      if (trimmed.endsWith('*/')) {
        inMultiLineComment = false;
      }
      removedCount += 1;
      continue;
    }
    
    if (inMultiLineComment) {
      if (trimmed.endsWith('*/')) {
        inMultiLineComment = false;
      }
      removedCount += 1;
      continue;
    }
    
    if (trimmed.startsWith('//')) {
      if (shouldKeepComment(line)) {
        cleaned.push(line);
      } else {
        removedCount += 1;
      }
      continue;
    }
    
    cleaned.push(line);
  }
  
  const finalLines = [];
  let blankCount = 0;
  
  for (const line of cleaned) {
    if (line.trim() === '') {
      blankCount += 1;
      if (blankCount <= 2) {
        finalLines.push(line);
      }
    } else {
      blankCount = 0;
      finalLines.push(line);
    }
  }
  
  fs.writeFileSync(filePath, finalLines.join('\n'));
  console.log(`  Removed ${removedCount} commented lines`);
  
  return removedCount;
}

// Process files
const filesToClean = [
  'test/IRIS/IRISSEND.js',
  'test/globalHooks.js',
  'helpers/utils.js',
];

let totalRemoved = 0;

for (const file of filesToClean) {
  if (fs.existsSync(file)) {
    totalRemoved += cleanFile(file);
  } else {
    console.log(`Skipping ${file} (not found)`);
  }
}

console.log(`\nTotal commented lines removed: ${totalRemoved}`);
