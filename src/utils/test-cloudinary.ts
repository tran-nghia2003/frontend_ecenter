// Utility to test Cloudinary configuration
// Auto-log on page load and make function available globally

function testCloudinaryConfig() {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  
  console.group('🔍 Cloudinary Configuration Test');
  console.log('Cloud Name:', cloudName || '❌ MISSING');
  console.log('Upload Preset:', preset || '❌ MISSING');
  
  // Debug: Show ALL env vars (including non-VITE_)
  console.log('🔍 ALL import.meta.env:', import.meta.env);
  console.log('🔍 VITE_ env vars:', Object.keys(import.meta.env).filter(k => k.startsWith('VITE_')));
  console.log('🔍 MODE:', import.meta.env.MODE);
  console.log('🔍 DEV:', import.meta.env.DEV);
  console.log('🔍 PROD:', import.meta.env.PROD);
  
  if (!cloudName || !preset) {
    console.error('❌ Configuration incomplete!');
    console.log('📝 Possible issues:');
    console.log('   1. File .env.local not in frontend/ directory');
    console.log('   2. Dev server not restarted after creating .env.local');
    console.log('   3. File encoding issue (should be UTF-8 without BOM)');
    console.log('   4. Variable names must start with VITE_');
    console.log('📝 Current file location should be: frontend/.env.local');
    console.groupEnd();
    return false;
  }
  
  console.log('✅ Configuration looks good!');
  console.groupEnd();
  return true;
}

// Test upload function
async function testCloudinaryUpload() {
  console.group('🧪 Testing Cloudinary Upload');
  
  // Create a small test image (1x1 pixel PNG)
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FF0000';
    ctx.fillRect(0, 0, 1, 1);
  }
  
  canvas.toBlob(async (blob) => {
    if (!blob) {
      console.error('❌ Failed to create test image');
      console.groupEnd();
      return;
    }
    
    const file = new File([blob], 'test.png', { type: 'image/png' });
    console.log('Test file created:', { name: file.name, size: file.size, type: file.type });
    
    try {
      const { uploadFileToStorage } = await import('../services/upload.service');
      const url = await uploadFileToStorage(file, 'test-uploads');
      console.log('✅ Upload test successful!');
      console.log('URL:', url);
      console.groupEnd();
    } catch (error: any) {
      console.error('❌ Upload test failed:', error);
      console.error('Error details:', error.message);
      console.groupEnd();
    }
  }, 'image/png');
}

// Make it available globally for easy testing
if (typeof window !== 'undefined') {
  (window as any).testCloudinary = testCloudinaryConfig;
  (window as any).testCloudinaryConfig = testCloudinaryConfig;
  (window as any).testCloudinaryUpload = testCloudinaryUpload;
  
  // Auto-run test when page loads (only in dev mode)
  if (import.meta.env.DEV) {
    // Delay to ensure console is ready
    setTimeout(() => {
      console.log('%c💡 Tip: Run testCloudinary() to test config, or testCloudinaryUpload() to test upload', 'color: #1890ff; font-weight: bold;');
      testCloudinaryConfig();
    }, 1000);
  }
}

export { testCloudinaryConfig };

