// Cloudinary upload service (direct upload from frontend)
// Expect env vars: VITE_CLOUDINARY_CLOUD_NAME, VITE_CLOUDINARY_UPLOAD_PRESET

export async function uploadFileToStorage(file: File, pathPrefix: string): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;

  // Debug: Log environment variables (remove in production)
  console.log('Cloudinary Config:', {
    cloudName: cloudName || 'MISSING',
    preset: preset || 'MISSING',
    allEnv: Object.keys(import.meta.env).filter(k => k.startsWith('VITE_'))
  });

  if (!cloudName || !preset) {
    const missing = [];
    if (!cloudName) missing.push('VITE_CLOUDINARY_CLOUD_NAME');
    if (!preset) missing.push('VITE_CLOUDINARY_UPLOAD_PRESET');
    throw new Error(`Missing Cloudinary config: ${missing.join(', ')}. Please set these in .env.local and restart the dev server.`);
  }

  // Validate file
  if (!file || !(file instanceof File)) {
    throw new Error('Invalid file provided');
  }

  // Simple direct upload (no local cache, no special flags)
  const url = `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`;

  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', preset);
  // Only append folder if provided (preset may have its own folder setting)
  if (pathPrefix) {
    form.append('folder', pathPrefix);
  }

  try {
    console.group('📤 Starting Cloudinary Upload');
    console.log('File info:', { 
      name: file.name, 
      size: file.size, 
      type: file.type,
      lastModified: new Date(file.lastModified)
    });
    console.log('Upload config:', { url, preset, folder: pathPrefix });
    
    const res = await fetch(url, { 
      method: 'POST', 
      body: form,
    });

    console.log('Response status:', res.status, res.statusText);
    console.log('Response headers:', Object.fromEntries(res.headers.entries()));

    if (!res.ok) {
      let errorText = '';
      try {
        errorText = await res.text();
        console.error('❌ Error response text:', errorText);
        const errorJson = JSON.parse(errorText);
        console.error('❌ Cloudinary error response:', errorJson);
        console.groupEnd();
        throw new Error(`Cloudinary upload failed (${res.status}): ${errorJson.error?.message || errorText}`);
      } catch (parseError) {
        console.error('❌ Cloudinary error (non-JSON):', errorText);
        console.error('❌ Parse error:', parseError);
        console.groupEnd();
        throw new Error(`Cloudinary upload failed (${res.status}): ${errorText || 'Unknown error'}`);
      }
    }

    const data = await res.json();
    console.log('✅ Cloudinary upload success!');
    console.log('Response data:', data);
    console.log('Secure URL:', data.secure_url);
    console.groupEnd();
    
    if (!data.secure_url) {
      throw new Error('Cloudinary response missing secure_url');
    }
    
    return data.secure_url as string;
  } catch (error: any) {
    console.error('❌ Upload error caught:', error);
    console.error('Error type:', typeof error);
    console.error('Error message:', error?.message);
    console.error('Error stack:', error?.stack);
    console.groupEnd();
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Upload failed: ${error?.message || 'Unknown error'}`);
  }
}

