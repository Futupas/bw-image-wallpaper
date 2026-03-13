'use strict';

// ==========================================
// CONSTANTS
// ==========================================
const CANVAS_WIDTH = 1170;
const CANVAS_HEIGHT = 2532;
const DEFAULT_SIZE_PERCENT = 70; 
const DEFAULT_IMAGE_PATH = 'IMG_3687.JPG'; 

// 0 = Pastel (Lightness 82%), 1 = Original (Lightness 50%)
const GRADIENT_STYLE_MODE = 0.01;

const SMOOTHING_BLUR_PX = 4;   
const THRESHOLD = 120;         
const NOISE_ELIMINATOR = 50;   

function drawBackground(ctx, width, height) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
}

function createForegroundGradient(ctx, x, y, width, height) {
    const grad = ctx.createLinearGradient(x, y, x + width, y);
    // Interpolate Lightness: 82% at mode 0, 50% at mode 1
    const lightness = 82 - (GRADIENT_STYLE_MODE * 32); 
    const hues = [0, 60, 120, 180, 240, 300, 360];
    
    hues.forEach((hue, index) => {
        grad.addColorStop(index / (hues.length - 1), `hsl(${hue}, 100%, ${lightness}%)`);
    });
    return grad;
}

const sizeInput = document.getElementById('sizeInput');
if (sizeInput) sizeInput.value = DEFAULT_SIZE_PERCENT;

// ==========================================
// STATE & ELEMENTS
// ==========================================
const fileInput = document.getElementById('fileInput');
const xInput = document.getElementById('xInput');
const yInput = document.getElementById('yInput');
const mainCanvas = document.getElementById('mainCanvas');
const ctx = mainCanvas ? mainCanvas.getContext('2d') : null;

if (mainCanvas) {
    mainCanvas.width = CANVAS_WIDTH;
    mainCanvas.height = CANVAS_HEIGHT;
}

let processedSvgImage = null;
let originalCroppedRatio = 1;

if (ctx) drawBackground(ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

// ==========================================
// EVENT LISTENERS & INITIALIZATION
// ==========================================
if (sizeInput && !sizeInput.value) sizeInput.value = DEFAULT_SIZE_PERCENT;

[sizeInput, xInput, yInput].forEach(input => {
    if (input) input.addEventListener('input', () => { if (processedSvgImage) renderWallpaper(); });
});

if (fileInput) {
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => processUploadedImage(img);
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        }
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

function loadDefaultImage() {
    const img = new Image();
    img.onload = () => processUploadedImage(img);
    img.src = DEFAULT_IMAGE_PATH;
}
loadDefaultImage();

// ==========================================
// CORE LOGIC
// ==========================================
function processUploadedImage(img) {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = img.width;
    tempCanvas.height = img.height;
    const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
    
    tempCtx.filter = `blur(${SMOOTHING_BLUR_PX}px)`;
    tempCtx.drawImage(img, 0, 0);

    const imgData = tempCtx.getImageData(0, 0, img.width, img.height);
    const data = imgData.data;
    let minX = img.width, minY = img.height, maxX = 0, maxY = 0;
    
    for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
            const i = (y * img.width + x) * 4;
            const luminance = (data[i] * 0.299 + data[i+1] * 0.587 + data[i+2] * 0.114);
            if (data[i+3] > 50 && luminance < THRESHOLD) {
                if (x < minX) minX = x; if (y < minY) minY = y;
                if (x > maxX) maxX = x; if (y > maxY) maxY = y;
                data[i] = data[i+1] = data[i+2] = 0; data[i+3] = 255;
            } else { data[i+3] = 0; }
        }
    }

    if (minX > maxX || minY > maxY) { minX = 0; minY = 0; maxX = img.width; maxY = img.height; }
    originalCroppedRatio = (maxX - minX + 1) / (maxY - minY + 1);

    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = maxX - minX + 1;
    croppedCanvas.height = maxY - minY + 1;
    const croppedCtx = croppedCanvas.getContext('2d');
    tempCtx.putImageData(imgData, 0, 0);
    croppedCtx.drawImage(tempCanvas, minX, minY, croppedCanvas.width, croppedCanvas.height, 0, 0, croppedCanvas.width, croppedCanvas.height);
    
    const svgString = ImageTracer.imagedataToSVG(croppedCtx.getImageData(0, 0, croppedCanvas.width, croppedCanvas.height), { ltres: 5, qtres: 5, pathomit: NOISE_ELIMINATOR, strokewidth: 0 });
    const url = URL.createObjectURL(new Blob([svgString], {type: 'image/svg+xml'}));
    
    processedSvgImage = new Image();
    processedSvgImage.onload = () => { renderWallpaper(); URL.revokeObjectURL(url); };
    processedSvgImage.src = url;
}

function renderWallpaper() {
    if (!processedSvgImage || !ctx) return;

    // MANDATORY: Update DOM attributes every time we render to apply constant changes
    mainCanvas.width = CANVAS_WIDTH;
    mainCanvas.height = CANVAS_HEIGHT;

    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawBackground(ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Scaling logic relative to the internal CANVAS_WIDTH
    const sizePercent = sizeInput ? (parseFloat(sizeInput.value) || DEFAULT_SIZE_PERCENT) : DEFAULT_SIZE_PERCENT;
    const targetWidth = CANVAS_WIDTH * (sizePercent / 100);
    const targetHeight = targetWidth / originalCroppedRatio;

    const offsetX = xInput ? (parseFloat(xInput.value) || 0) : 0;
    const offsetY = yInput ? (parseFloat(yInput.value) || 0) : 0;
    
    // Position relative to the center of the internal buffer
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

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(fgCanvas, 0, 0);
}
