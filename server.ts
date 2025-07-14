import { serve } from "bun";
import { writeFile, readFile } from "fs/promises";

const filePath = "images.json";

// Ensure images.json exists and is valid
async function initStore() {
  try {
    await Bun.file(filePath).json(); // will throw if invalid JSON
  } catch {
    await writeFile(filePath, "[]", "utf8");
  }
}

// Read images from JSON file
async function readImages() {
  try {
    const data = await readFile(filePath, "utf8");
    return JSON.parse(data) as { imageBase64: string; imageName: string; uploadedAt: string }[];
  } catch {
    return [];
  }
}

// Append new image
async function addImage(imageBase64: string, imageName: string) {
  const images = await readImages();
  images.push({
    imageBase64,
    imageName,
    uploadedAt: new Date().toISOString(),
  });
  await writeFile(filePath, JSON.stringify(images, null, 2), "utf8");
}

await initStore();

serve({
  port: 3000,

  async fetch(req) {
    const url = new URL(req.url);

    // POST /upload
    if (req.method === "POST" && url.pathname === "/upload") {
      try {
        const { imageBase64, imageName } = await req.json();

        if (
          typeof imageBase64 !== "string" ||
          typeof imageName !== "string" ||
          !/^([A-Za-z0-9+/=])+$/g.test(imageBase64)
        ) {
          return new Response("Invalid payload", { status: 400 });
        }

        await addImage(imageBase64.trim(), imageName.trim());
        return new Response("Image uploaded");
      } catch (err) {
        return new Response("Malformed request", { status: 400 });
      }
    }

    // GET /
    if (req.method === "GET" && url.pathname === "/") {
      const images = (await readImages()).reverse(); // show latest first

      const html = `<!DOCTYPE html>
<html>
<head><title>Base64 Gallery</title></head>
<body>
  <h1>Uploaded Images</h1>
  ${images
    .map(
      ({ imageBase64, imageName, uploadedAt }) => `
      <div style="margin-bottom:20px;">
        <p><strong>${imageName}</strong> - <em>${new Date(uploadedAt).toLocaleString()}</em></p>
        <img src="data:image/png;base64,${imageBase64}" style="max-width:300px;"/>
      </div>
    `
    )
    .join("")}
</body>
</html>`;

      return new Response(html, {
        headers: { "Content-Type": "text/html" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
});
