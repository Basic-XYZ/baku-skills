#!/usr/bin/env node

require("../lib/skill-manager").main().catch((error) => {
  console.error(`skills: ${error.message}`);
  process.exitCode = 1;
});
