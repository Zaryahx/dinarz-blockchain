import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';

/**
 * Simple utility to check if the mining module is properly set up
 */
function checkMiningSetup() {
  console.log(chalk.cyan('📋 Checking Dinarz Mining Pool Server Dependencies...'));
  
  // Check for required files
  const requiredFiles = [
    'stratum-server.ts',
    'remote-mining-server.ts',
    'pool-server.ts'
  ];
  
  let allFilesExist = true;
  requiredFiles.forEach(file => {
    const filePath = path.join(__dirname, file);
    if (fs.existsSync(filePath)) {
      console.log(chalk.green(`✅ Found ${file}`));
    } else {
      console.log(chalk.red(`❌ Missing ${file}`));
      allFilesExist = false;
    }
  });
  
  // Check node_modules dependencies
  try {
    require('express');
    console.log(chalk.green('✅ Express is installed'));
  } catch (error) {
    console.log(chalk.red('❌ Express is not installed - run npm install express'));
    allFilesExist = false;
  }
  
  try {
    require('socket.io');
    console.log(chalk.green('✅ Socket.IO is installed'));
  } catch (error) {
    console.log(chalk.red('❌ Socket.IO is not installed - run npm install socket.io'));
    allFilesExist = false;
  }
  
  // Check path resolution
  const projectRoot = path.resolve(__dirname, '../..');
  const dashboardPath = path.join(projectRoot, 'dashboard/backend');
  const dashboardExists = fs.existsSync(dashboardPath);
  
  if (dashboardExists) {
    console.log(chalk.green(`✅ Found dashboard backend at ${dashboardPath}`));
  } else {
    console.log(chalk.red(`❌ Dashboard backend not found at ${dashboardPath}`));
    allFilesExist = false;
  }
  
  console.log('');
  if (allFilesExist) {
    console.log(chalk.green('✅ All dependencies are properly installed!'));
  } else {
    console.log(chalk.red('❌ Some dependencies are missing. Please fix the issues above.'));
  }
  
  // Return project structure info for debugging
  return {
    projectRoot,
    miningRoot: __dirname,
    dashboardPath,
    dashboardExists
  };
}

// Run if executed directly
if (require.main === module) {
  const info = checkMiningSetup();
  console.log('\nProject structure:');
  console.log(JSON.stringify(info, null, 2));
}

export { checkMiningSetup };
