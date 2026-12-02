import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function POST(req: NextRequest) {
  try {
    const { imageBase64, employeeId } = await req.json();

    if (!imageBase64 || !employeeId) {
      return NextResponse.json({ error: 'imageBase64 and employeeId are required' }, { status: 400 });
    }

    // Only real image types, and an id without path characters: the file is served from public/,
    // so an .html/.svg upload would run scripts on our origin and "../" would escape the folder.
    const matches = typeof imageBase64 === 'string' && imageBase64.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/);
    if (!matches) {
      return NextResponse.json({ error: 'Format accepté : PNG, JPEG ou WebP en base64' }, { status: 400 });
    }
    if (typeof employeeId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(employeeId)) {
      return NextResponse.json({ error: 'employeeId invalide' }, { status: 400 });
    }

    const extension = matches[1] === 'png' || matches[1] === 'webp' ? matches[1] : 'jpg';
    const imageBuffer = Buffer.from(matches[2], 'base64');
    
    // Generate a unique filename
    const filename = `photo_${employeeId}_${Date.now()}.${extension}`;
    const uploadDir = path.join(process.cwd(), 'public', 'image-carte');

    // Ensure directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, filename);
    fs.writeFileSync(filePath, imageBuffer);

    // Return the public URL
    const fileUrl = `/image-carte/${filename}`;

    return NextResponse.json({ success: true, url: fileUrl });
  } catch (error: any) {
    console.error('Upload Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
