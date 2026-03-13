'use strict';

// ==========================================
// CONSTANTS
// ==========================================
const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;
const DEFAULT_SIZE_PERCENT = 90; // Now represents % of WIDTH
const DEFAULT_IMAGE_PATH = 'IMG_3687.JPG'; // Path to your default image

function drawBackground(ctx, width, height) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
}

function createForegroundGradient(ctx, x, y, width, height) {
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
// STATE & ELEMENTS
// ==========================================
const fileInput = document.getElementById('fileInput');
const sizeInput = document.getElementById('sizeInput');
const xInput = document.getElementById('xInput');
const yInput = document.getElementById('yInput');
const mainCanvas = document.getElementById('mainCanvas');
const ctx = mainCanvas.getContext('2d');

// Ensure size input defaults to 90 if it exists in HTML
if (sizeInput && !sizeInput.value) {
    sizeInput.value = DEFAULT_SIZE_PERCENT;
}

mainCanvas.width = CANVAS_WIDTH;
mainCanvas.height = CANVAS_HEIGHT;

let processedSvgImage = null;
let originalCroppedRatio = 1;

// Initialize empty canvas
drawBackground(ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

// ==========================================
// EVENT LISTENERS
// ==========================================
if (sizeInput && xInput && yInput) {
    [sizeInput, xInput, yInput].forEach(input => {
        input.addEventListener('input', () => {
            if (processedSvgImage) renderWallpaper();
        });
    });
}

if (fileInput) {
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
}

const downloadBtn = document.getElementById('downloadBtn');
if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
        const link = document.createElement('a');
        link.download = 'wallpaper.png';
        link.href = mainCanvas.toDataURL('image/png');
        link.click();
    });
}

// ==========================================
// INITIALIZATION: LOAD DEFAULT IMAGE
// ==========================================
function loadDefaultImage() {
    const img = new Image();
    img.onload = () => {
        processUploadedImage(img);
    };
    img.onerror = () => {
        console.warn('Default image not found at path: ' + DEFAULT_IMAGE_PATH + '. Waiting for user upload.');
    };
    img.src = DEFAULT_IMAGE_PATH;
}

// Start by trying to load the default image
loadDefaultImage();

// ==========================================
// CORE LOGIC
// ==========================================
function processUploadedImage(img) {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = img.width;
    tempCanvas.height = img.height;
    const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
    tempCtx.drawImage(img, 0, 0);

    const imgData = tempCtx.getImageData(0, 0, img.width, img.height);
    const data = imgData.data;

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
                
                // Force pixel to pure black
                data[i] = 0; data[i+1] = 0; data[i+2] = 0; data[i+3] = 255;
            } else {
                // Force white pixels to transparent
                data[i+3] = 0; 
            }
        }
    }

    if (minX > maxX || minY > maxY) {
        minX = 0; minY = 0; maxX = img.width; maxY = img.height;
    }

    const cropWidth = maxX - minX + 1;
    const cropHeight = maxY - minY + 1;
    originalCroppedRatio = cropWidth / cropHeight;

    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = cropWidth;
    croppedCanvas.height = cropHeight;
    const croppedCtx = croppedCanvas.getContext('2d');
    
    tempCtx.putImageData(imgData, 0, 0);
    croppedCtx.drawImage(tempCanvas, minX, minY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
    
    const croppedImgData = croppedCtx.getImageData(0, 0, cropWidth, cropHeight);

    // Requires ImageTracer to be loaded in the HTML
    if (typeof ImageTracer === 'undefined') {
        console.error("ImageTracer is not defined. Please include it in your HTML.");
        return;
    }

    const tracerOptions = { 
        ltres: 0.1,
        qtres: 0.1,
        scale: 1,
        strokewidth: 0
    };

    const svgString = ImageTracer.imagedataToSVG(croppedImgData, tracerOptions);
    const svgBlob = new Blob([svgString], {type: 'image/svg+xml;charset=utf-8'});
    const url = URL.createObjectURL(svgBlob);
    
    processedSvgImage = new Image();
    processedSvgImage.onload = () => {
        renderWallpaper();
        URL.revokeObjectURL(url);
    };
    processedSvgImage.src = url;
}

function renderWallpaper() {
    if (!processedSvgImage) return;

    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawBackground(ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Calculate size based on WIDTH now, as requested
    const sizePercent = sizeInput ? (parseFloat(sizeInput.value) || DEFAULT_SIZE_PERCENT) : DEFAULT_SIZE_PERCENT;
    const targetWidth = CANVAS_WIDTH * (sizePercent / 100);
    const targetHeight = targetWidth / originalCroppedRatio;

    const offsetX = xInput ? (parseFloat(xInput.value) || 0) : 0;
    const offsetY = yInput ? (parseFloat(yInput.value) || 0) : 0;
    
    const drawX = (CANVAS_WIDTH / 2) - (targetWidth / 2) + offsetX;
    const drawY = (CANVAS_HEIGHT / 2) - (targetHeight / 2) + offsetY;

    const fgCanvas = document.createElement('canvas');
    fgCanvas.width = CANVAS_WIDTH;
    fgCanvas.height = CANVAS_HEIGHT;
    const fgCtx = fgCanvas.getContext('2d');

    fgCtx.drawImage(processedSvgImage, drawX, drawY, targetWidth, targetHeight);
    fgCtx.globalCompositeOperation = 'source-in';
    
    fgCtx.fillStyle = createForegroundGradient(fgCtx, drawX, drawY, targetWidth, targetHeight);
    fgCtx.fillRect(drawX, drawY, targetWidth, targetHeight);

    ctx.drawImage(fgCanvas, 0, 0);
}
