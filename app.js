'use strict';

// ==========================================
// CONSTANTS (Configure your defaults here)
// ==========================================

// Rule 7: Specify canvas size
const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080; 

// Rule 6: Default position is center, default size 30% of height
const DEFAULT_SIZE_PERCENT = 30;

// Rule 4 & 5: Background and Foreground configuration
// Boss, you can change these functions to return solid colors or different gradients.

function drawBackground(ctx, width, height) {
    // Default background: Just black
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
}

function createForegroundGradient(ctx, x, y, width, height) {
    // Default foreground: HSL gradient from red to red
    // Creating a diagonal gradient over the icon's area
    const grad = ctx.createLinearGradient(x, y, x + width, y + height);
    grad.addColorStop(0,    'hsl(0, 100%, 50%)');
    grad.addColorStop(0.16, 'hsl(60, 100%, 50%)');
    grad.addColorStop(0.33, 'hsl(120, 100%, 50%)');
    grad.addColorStop(0.5,  'hsl(180, 100%, 50%)');
    grad.addColorStop(0.66, 'hsl(240, 100%, 50%)');
    grad.addColorStop(0.83, 'hsl(300, 100%, 50%)');
    grad.addColorStop(1,    'hsl(360, 100%, 50%)');
    return grad;
}

// ==========================================
// SYSTEM LOGIC 
// ==========================================

const fileInput = document.getElementById('fileInput');
const sizeInput = document.getElementById('sizeInput');
const xInput = document.getElementById('xInput');
const yInput = document.getElementById('yInput');
const mainCanvas = document.getElementById('mainCanvas');
const downloadBtn = document.getElementById('downloadBtn');
const ctx = mainCanvas.getContext('2d');

mainCanvas.width = CANVAS_WIDTH;
mainCanvas.height = CANVAS_HEIGHT;

let processedSvgImage = null;
let originalCroppedRatsiteOperation = 'source-in';

    // 3. Draw the gradient over it
    fgCtx.fillStyle = createForegroundGradient(fgCtx, drawX, drawY, targetWidth, targetHeight);
    fgCtx.fillRect(drawX, drawY, targetWidth, targetHeight);

    // Finally, draw the foreground canvas onto our main wallpaper canvas
    ctx.drawImage(fgCanvas, 0, 0);
}io = 1;

// Initialize empty canvas
drawBackground(ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

// Event Listeners for controls
[sizeInput, xInput, yInput].forEach(input => {
    input.addEventListener('input', () => {
        if (processedSvgImage) renderWallpaper();
    });
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        const img = new Image();
        img.onload = () => processUploadedImage(img);
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
});

downloadBtn.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'wallpaper.png';
    link.href = mainCanvas.toDataURL('image/png');
    link.click();
});

function processUploadedImage(img) {
    // 1. Draw uploaded image to an offscreen canvas to analyze pixels
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = img.width;
    tempCanvas.height = img.height;
    const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
    tempCtx.drawImage(img, 0, 0);

    const imgData = tempCtx.getImageData(0, 0, img.width, img.height);
    const data = imgData.data;

    // Rule 2: Remove useless borders (Find Bounding Box of non-white pixels)
    let minX = img.width, minY = img.height, maxX = 0, maxY = 0;
    
    for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
            const i = (y * img.width + x) * 4;
            const r = data[i], g = data[i+1], b = data[i+2], a = data[i+3];
            
            // If pixel is NOT white/light-gray
            if (a > 50 && (r < 240 || g < 240 || b < 240)) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
                
                // Force pixel to pure black and fully opaque for perfect tracing
                data[i] = 0; data[i+1] = 0; data[i+2] = 0; data[i+3] = 255;
            } else {
                // Force white pixels to be completely transparent so the tracer ignores them
                data[i+3] = 0; 
            }
        }
    }

    // Fallback if image was entirely white
    if (minX > maxX || minY > maxY) {
        minX = 0; minY = 0; maxX = img.width; maxY = img.height;
    }

    const cropWidth = maxX - minX + 1;
    const cropHeight = maxY - minY + 1;
    originalCroppedRatio = cropWidth / cropHeight;

    // Create a cropped ImageData object
    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = cropWidth;
    croppedCanvas.height = cropHeight;
    const croppedCtx = croppedCanvas.getContext('2d');
    
    // Put modified (black & transparent) data back, then draw the cropped region
    tempCtx.putImageData(imgData, 0, 0);
    croppedCtx.drawImage(tempCanvas, minX, minY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
    
    const croppedImgData = croppedCtx.getImageData(0, 0, cropWidth, cropHeight);

    // Rule 10: Flatten curves & make them more beautiful using ImageTracer
    const tracerOptions = { 
        ltres: 0.1,    // Linear error threshold (lower = more precise/smooth)
        qtres: 0.1,    // Quadratic error threshold
        scale: 1,      // Scale
        strokewidth: 0 // We just want the filled shape
    };

    const svgString = ImageTracer.imagedataToSVG(croppedImgData, tracerOptions);
    
    // Convert SVG string to loadable Image
    const svgBlob = new Blob([svgString], {type: 'image/svg+xml;charset=utf-8'});
    const url = URL.createObjectURL(svgBlob);
    
    processedSvgImage = new Image();
    processedSvgImage.onload = () => {
        renderWallpaper();
        URL.revokeObjectURL(url); // Cleanup
    };
    processedSvgImage.src = url;
}

function renderWallpaper() {
    if (!processedSvgImage) return;

    // Clear and draw background
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawBackground(ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Calculate dimensions based on inputs
    const sizePercent = parseFloat(sizeInput.value) || DEFAULT_SIZE_PERCENT;
    const targetHeight = CANVAS_HEIGHT * (sizePercent / 100);
    const targetWidth = targetHeight * originalCroppedRatio;

    // Calculate positions
    const offsetX = parseFloat(xInput.value) || 0;
    const offsetY = parseFloat(yInput.value) || 0;
    const drawX = (CANVAS_WIDTH / 2) - (targetWidth / 2) + offsetX;
    const drawY = (CANVAS_HEIGHT / 2) - (targetHeight / 2) + offsetY;

    // We use an offscreen canvas to apply the gradient specifically to the icon's shape
    const fgCanvas = document.createElement('canvas');
    fgCanvas.width = CANVAS_WIDTH;
    fgCanvas.height = CANVAS_HEIGHT;
    const fgCtx = fgCanvas.getContext('2d');

    // 1. Draw the smooth vector icon (which is pure black) onto the offscreen canvas
    fgCtx.drawImage(processedSvgImage, drawX, drawY, targetWidth, targetHeight);

    // 2. Change composite mode so the gradient only paints WHERE the icon exists
    fgCtx.globalCompositeOperation = 'source-in';

    // 3. Draw the gradient over it
    fgCtx.fillStyle = createForegroundGradient(fgCtx, drawX, drawY, targetWidth, targetHeight);
    fgCtx.fillRect(drawX, drawY, targetWidth, targetHeight);

    // Finally, draw the foreground canvas onto our main wallpaper canvas
    ctx.drawImage(fgCanvas, 0, 0);
}
