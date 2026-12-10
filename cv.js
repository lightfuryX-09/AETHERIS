import {
    FilesetResolver,
    HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/vision_bundle.mjs";
import {
    handleCVGesture,
    handleCVZoom,
    handleCVPan
} from "./main.js";
// ========================================
// AETHERIS — COMPUTER VISION ENGINE
// ========================================

let handLandmarker = null;
let cameraStream = null;
let animationFrame = null;
let running = false;
let lastVideoTime = -1;

const MODEL_PATH = "./hand_landmarker.task";

// Hand landmark connections
const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
];

// ========================================
// CREATE CV INTERFACE
// ========================================

const panel = document.createElement("div");

panel.id = "aetherisCVPanel";

panel.innerHTML = `
    <div class="cv-header">
        <span>AETHERIS | CV ENGINE</span>
        <span id="cvStatus">OFFLINE</span>
    </div>

    <div id="cvPreview">
        <video id="cvVideo" autoplay playsinline muted></video>
        <canvas id="cvCanvas"></canvas>
    </div>

    <p id="cvMessage">Computer vision standby</p>

<div id="cvGesture">
    GESTURE: <span id="cvGestureValue">NONE</span>
</div>

<button id="cvToggle">START HAND TRACKING</button>
`;

document.body.appendChild(panel);

// ========================================
// CV INTERFACE STYLING
// ========================================

const style = document.createElement("style");

style.textContent = `
#aetherisCVPanel {
    position: fixed;
    bottom: 22px;
    right: 22px;
    width: 320px;
    padding: 15px;
    background: rgba(7, 14, 30, 0.96);
    border: 1px solid rgba(70, 150, 255, 0.4);
    border-radius: 14px;
    color: white;
    z-index: 9999;
    font-family: Arial, sans-serif;
    box-shadow: 0 0 25px rgba(30, 110, 255, 0.15);
}

.cv-header {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    letter-spacing: 1px;
    margin-bottom: 12px;
}

#cvStatus {
    color: #65baff;
}

#cvPreview {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    border-radius: 9px;
    background: #050b17;
    transform: scaleX(-1);
}

#cvVideo, #cvCanvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
}

#cvCanvas {
    pointer-events: none;
}

#cvMessage {
    font-size: 11px;
    color: #9bb5d6;
    margin: 12px 0;
}

#cvToggle {
    width: 100%;
    padding: 11px;
    border: 1px solid #398cff;
    border-radius: 7px;
    background: rgba(30, 100, 200, 0.2);
    color: white;
    cursor: pointer;
    letter-spacing: 1px;
    font-size: 11px;
}

#cvToggle:hover {
    background: rgba(30, 100, 200, 0.4);
}
#cvGesture {
    font-size: 11px;
    letter-spacing: 1px;
    color: #65baff;
    padding: 9px;
    margin-bottom: 10px;
    background: rgba(40, 100, 180, 0.12);
    border: 1px solid rgba(70, 150, 255, 0.2);
    border-radius: 6px;
}

#cvGestureValue {
    color: #4dffbd;
    font-weight: bold;
}
`;

document.head.appendChild(style);

// ========================================
// INTERFACE ELEMENTS
// ========================================

const video = document.getElementById("cvVideo");
const canvas = document.getElementById("cvCanvas");
const ctx = canvas.getContext("2d");

const status = document.getElementById("cvStatus");
const message = document.getElementById("cvMessage");
const toggle = document.getElementById("cvToggle");
const gestureValue = document.getElementById("cvGestureValue");

// ========================================
// INITIALISE MEDIAPIPE
// ========================================

async function initializeHandTracking() {

    message.textContent = "Loading hand detection model...";

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm"
    );

    const options = {
        baseOptions: {
            modelAssetPath: MODEL_PATH,
            delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: 2,
       minHandDetectionConfidence: 0.55,
       minHandPresenceConfidence: 0.55,
       minTrackingConfidence: 0.55
    };

    try {
        handLandmarker = await HandLandmarker.createFromOptions(
            vision, options
        );
    } catch (gpuError) {
        console.warn("GPU unavailable. Trying CPU...", gpuError);

        options.baseOptions.delegate = "CPU";

        handLandmarker = await HandLandmarker.createFromOptions(
            vision, options
        );
    }

    console.log("AETHERIS CV: Hand model ready.");
}

// ========================================
// DRAW HAND LANDMARKS
// ========================================

function drawHand(landmarks) {

    const points = landmarks.map(point => ({
        x: point.x * canvas.width,
        y: point.y * canvas.height
    }));

    ctx.strokeStyle = "#52aaff";
    ctx.lineWidth = 3;

    HAND_CONNECTIONS.forEach(([start, end]) => {

        ctx.beginPath();

        ctx.moveTo(
            points[start].x,
            points[start].y
        );

        ctx.lineTo(
            points[end].x,
            points[end].y
        );

        ctx.stroke();
    });

    points.forEach(point => {

        ctx.beginPath();

        ctx.arc(
            point.x,
            point.y,
            4,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#4dffbd";
        ctx.fill();
    });
}

// ========================================
// GESTURE RECOGNITION — VERSION 1
// ========================================

let candidateGesture = "NONE";
let gestureFrameCount = 0;
let stableGesture = "NONE";

const GESTURE_STABILITY_FRAMES = 8;
// SWIPE TRACKING
let swipeHistory = [];
let lastSwipeTime = 0;
let lastSwipeDirection = "";
let navigationModeActive = false;
let fistHoldStart = null;
let fistActivationTriggered = false;
let smoothedPalm = null;
let lastPinchTime = 0;
const PINCH_COOLDOWN = 1200;
let pinchTriggered = false;
const SMOOTHING_FACTOR = 0.35;
// ==========================================
// AETHERIS — POINTING HAND MAP TRACKING
// ==========================================
let previousPointPosition = null;

let smoothedPanX = 0;
let smoothedPanY = 0;

const MAP_PAN_SENSITIVITY = 650;
const MAP_PAN_SMOOTHING = 0.12;
const MAP_PAN_DEADZONE = 0.8;
// ========================================
// TWO-HAND RECOGNITION STATES
// ========================================
const handGestureStates = [
    {
        candidate: "NONE",
        frameCount: 0,
        stable: "NONE",
        transitionFrames: 0
    },
    {
        candidate: "NONE",
        frameCount: 0,
        stable: "NONE",
        transitionFrames: 0
    }
];
// ========================================
// TWO-HAND ZOOM CONFIGURATION
// ========================================

let smoothedZoomDistance = null;

const TWO_HAND_ZOOM_THRESHOLD = 0.035;
const TWO_HAND_ZOOM_COOLDOWN = 700;
let twoHandZoomBaseline = null;
const ZOOM_SMOOTHING_FACTOR = 0.2;
let lastTwoHandZoomTime = 0;
const ACTIVATION_HOLD_MS = 1000;

const SWIPE_DISTANCE = 0.006;
const SWIPE_WINDOW = 650;
const SWIPE_COOLDOWN = 900;
const SWIPE_MIN_DURATION = 100;
const SWIPE_DIRECTION_RATIO = 1.5;

function distance(pointA, pointB) {
    return Math.hypot(
        pointA.x - pointB.x,
        pointA.y - pointB.y
    );
}
function classifyGesture(landmarks) {

    const wrist = landmarks[0];

    const indexExtended =
        distance(landmarks[8], wrist) >
        distance(landmarks[6], wrist) * 1.2;

    const middleExtended =
        distance(landmarks[12], wrist) >
        distance(landmarks[10], wrist) * 1.2;

    const ringExtended =
        distance(landmarks[16], wrist) >
        distance(landmarks[14], wrist) * 1.2;

    const pinkyExtended =
        distance(landmarks[20], wrist) >
        distance(landmarks[18], wrist) * 1.2;

    // Index finger pointing
    if (
        indexExtended &&
        !middleExtended &&
        !ringExtended &&
        !pinkyExtended
    ) {
        return "POINT";
    }

    // Existing pinch
    const pinchDistance = distance(
        landmarks[4],
        landmarks[8]
    );

    if (pinchDistance < 0.055) {
        return "PINCH";
    }

    // Existing open palm
    if (
        indexExtended &&
        middleExtended &&
        ringExtended &&
        pinkyExtended
    ) {
        return "OPEN PALM";
    }

    // Existing fist
    if (
        !indexExtended &&
        !middleExtended &&
        !ringExtended &&
        !pinkyExtended
    ) {
        return "FIST";
    }

    return "TRANSITION";
}
function updateGestureRecognition(landmarks, handIndex) {

    const state = handGestureStates[handIndex];
    const detectedGesture = classifyGesture(landmarks);

    // Allow brief transitions without losing the current gesture
    if (detectedGesture === "TRANSITION") {

        state.transitionFrames++;

        if (state.transitionFrames >= 5) {
            state.stable = "NONE";
            state.candidate = "NONE";
            state.frameCount = 0;
        }

        return;
    }

    // A valid gesture has returned
    state.transitionFrames = 0;

    if (detectedGesture === state.candidate) {
        state.frameCount++;
    } else {
        state.candidate = detectedGesture;
        state.frameCount = 1;
    }

    if (
        state.frameCount >= GESTURE_STABILITY_FRAMES &&
        state.stable !== state.candidate
    ) {
        state.stable = state.candidate;

        console.log(
            `AETHERIS HAND ${handIndex + 1}:`,
            state.stable
        );
    }
}

function updateNavigationActivation() {
    if (stableGesture === "FIST") {

        if (fistHoldStart === null) {
            fistHoldStart = performance.now();
        }

        const holdDuration = performance.now() - fistHoldStart;

        if (
            holdDuration >= ACTIVATION_HOLD_MS &&
            !fistActivationTriggered
        ) {
            navigationModeActive = !navigationModeActive;
            fistActivationTriggered = true;

            swipeHistory = [];

            console.log(
                "AETHERIS NAVIGATION:",
                navigationModeActive ? "ACTIVE" : "LOCKED"
            );

            message.textContent = navigationModeActive
                ? "Navigation mode activated"
                : "Navigation mode deactivated";
        }

    } else {
        fistHoldStart = null;
        fistActivationTriggered = false;
    }
}
function handlePinchSelection() {

    const now = performance.now();

    if (now - lastPinchTime < PINCH_COOLDOWN) {
        return;
    }

    lastPinchTime = now;

    const climateWindow = document.getElementById("climateWindow");

    if (!climateWindow) return;

    const isClimateOpen = !climateWindow.classList.contains("hidden");

    if (isClimateOpen) {
        document.getElementById("closeClimateButton")?.click();
        console.log("AETHERIS CV: BACK TO DASHBOARD");
    } else {
        document.getElementById("openClimateButton")?.click();
        console.log("AETHERIS CV: OPEN CLIMATE ANALYSIS");
    }
}

function updateSwipeRecognition(landmarks) {

    const now = performance.now();
if (
    !navigationModeActive ||
    stableGesture !== "OPEN PALM"
) {
    swipeHistory = [];
    smoothedPalm = null;
    return;
}
    
    // Calculate palm centre
    const palmPoints = [
        landmarks[0],
        landmarks[5],
        landmarks[9],
        landmarks[13],
        landmarks[17]
    ];

    const rawPalm = {
    x: palmPoints.reduce((sum, p) => sum + p.x, 0) / 5,
    y: palmPoints.reduce((sum, p) => sum + p.y, 0) / 5
};

if (smoothedPalm === null) {
    smoothedPalm = { ...rawPalm };
} else {
    smoothedPalm.x +=
        SMOOTHING_FACTOR * (rawPalm.x - smoothedPalm.x);

    smoothedPalm.y +=
        SMOOTHING_FACTOR * (rawPalm.y - smoothedPalm.y);
}

const palm = { ...smoothedPalm };

    swipeHistory.push({
        ...palm,
        time: now
    });

    swipeHistory = swipeHistory.filter(
        p => now - p.time <= SWIPE_WINDOW
    );

    if (swipeHistory.length < 5) return;

    if (now - lastSwipeTime < SWIPE_COOLDOWN) return;

    const first = swipeHistory[0];
    const last = swipeHistory[swipeHistory.length - 1];

    const duration = last.time - first.time;

    if (duration < SWIPE_MIN_DURATION) return;
    // Camera-mirrored horizontal correction
    const dx = first.x - last.x;
    // Natural hand-following direction
    const dy = last.y - first.y;

    const horizontal = Math.abs(dx);
    const vertical = Math.abs(dy);

    const displacement = Math.hypot(dx, dy);
    console.log("SWIPE MOVEMENT:", {
    dx,
    dy,
    displacement,
    samples: swipeHistory.length
});

    // Movement straightness
    let pathLength = 0;

    for (let i = 1; i < swipeHistory.length; i++) {
        const previous = swipeHistory[i - 1];
        const current = swipeHistory[i];

        pathLength += Math.hypot(
            current.x - previous.x,
            current.y - previous.y
        );
    }

    const straightness = displacement / (pathLength || 1);

    if (
        displacement < SWIPE_DISTANCE ||
        straightness < 0.72
    ) {
        return;
    }

    let direction = "";

    if (horizontal > vertical * SWIPE_DIRECTION_RATIO) {
        direction = dx > 0 ? "RIGHT" : "LEFT";
    }
    else if (vertical > horizontal * SWIPE_DIRECTION_RATIO) {
        direction = dy > 0 ? "DOWN" : "UP";
    }

    if (!direction) return;

    lastSwipeTime = now;

    gestureValue.textContent = `OPEN PALM · SWIPE ${direction}`;

    console.log("AETHERIS SWIPE:", direction, {
        dx,
        dy,
        displacement,
        straightness,
        duration
    });
    handleCVGesture(direction);
    swipeHistory = [];
}


// ==========================================
// AETHERIS — SMOOTH POINTING MAP MOVEMENT
// ==========================================

function updatePointingMap(landmarks) {

    const indexTip = landmarks[8];

    const currentPosition = {
        x: indexTip.x,
        y: indexTip.y
    };

    if (!previousPointPosition) {
        previousPointPosition = currentPosition;
        smoothedPanX = 0;
        smoothedPanY = 0;
        return;
    }

    const deltaX =
        (previousPointPosition.x - currentPosition.x) *
        MAP_PAN_SENSITIVITY;

    const deltaY =
        (previousPointPosition.y - currentPosition.y) *
        MAP_PAN_SENSITIVITY;

    // Exponential smoothing
    smoothedPanX +=
        (deltaX - smoothedPanX) * MAP_PAN_SMOOTHING;

    smoothedPanY +=
        (deltaY - smoothedPanY) * MAP_PAN_SMOOTHING;

    // Ignore tiny movements
    const movementX =
        Math.abs(smoothedPanX) > MAP_PAN_DEADZONE
            ? smoothedPanX
            : 0;

    const movementY =
        Math.abs(smoothedPanY) > MAP_PAN_DEADZONE
            ? smoothedPanY
            : 0;

    if (movementX !== 0 || movementY !== 0) {
        handleCVPan(movementX, movementY);
    }

    previousPointPosition = currentPosition;
}
function resetGestureRecognition() {

    candidateGesture = "NONE";
    gestureFrameCount = 0;
    stableGesture = "NONE";

    handGestureStates.forEach(state => {
        state.candidate = "NONE";
        state.frameCount = 0;
        state.stable = "NONE";
    });

    swipeHistory = [];
    lastSwipeDirection = "";
    smoothedPalm = null;

    gestureValue.textContent = "NONE";
}
// ========================================
// LIVE HAND DETECTION
// ========================================
// ========================================
// TWO-HAND PALM CENTRE
// ========================================

function getPalmCenter(landmarks) {

    const indices = [0, 5, 9, 13, 17];

    const x = indices.reduce(
        (sum, i) => sum + landmarks[i].x, 0
    ) / indices.length;

    const y = indices.reduce(
        (sum, i) => sum + landmarks[i].y, 0
    ) / indices.length;

    return { x, y };
}
// ========================================
// TWO-HAND ZOOM DETECTION
// ========================================
function updateTwoHandZoom(detectedHands) {

    if (
        detectedHands.length !== 2 ||
        handGestureStates[0].stable !== "OPEN PALM" ||
        handGestureStates[1].stable !== "OPEN PALM"
    ) {
        twoHandZoomBaseline = null;
        smoothedZoomDistance = null;
        return;
    }

    const palm1 = getPalmCenter(detectedHands[0]);
    const palm2 = getPalmCenter(detectedHands[1]);

    const rawDistance = Math.hypot(
        palm2.x - palm1.x,
        palm2.y - palm1.y
    );

    if (smoothedZoomDistance === null) {
        smoothedZoomDistance = rawDistance;
    } else {
        smoothedZoomDistance +=
            ZOOM_SMOOTHING_FACTOR * (rawDistance - smoothedZoomDistance);
    }

    const distance = smoothedZoomDistance;

    if (twoHandZoomBaseline === null) {
        twoHandZoomBaseline = distance;
        return;
    }

    const difference = distance - twoHandZoomBaseline;
    const currentTime = Date.now();

    if (
        Math.abs(difference) >= TWO_HAND_ZOOM_THRESHOLD &&
        currentTime - lastTwoHandZoomTime >= TWO_HAND_ZOOM_COOLDOWN
    ) {
        if (difference > 0) {
            handleCVZoom("IN");
        } else {
            handleCVZoom("OUT");
        }

        twoHandZoomBaseline = distance;
        lastTwoHandZoomTime = currentTime;
    }
}
function detectHands() {

    if (!running) return;

    if (
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime
    ) {

        lastVideoTime = video.currentTime;

        if (
            canvas.width !== video.videoWidth ||
            canvas.height !== video.videoHeight
        ) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        }

        const results = handLandmarker.detectForVideo(
            video,
            performance.now()
        );

        ctx.clearRect(
            0, 0,
            canvas.width,
            canvas.height
        );

       const detectedHands = results.landmarks || [];
       console.log(
    "DETECTED HAND COUNT:",
    detectedHands.length
);

detectedHands.forEach(drawHand);
detectedHands.forEach((landmarks, index) => {
    updateGestureRecognition(landmarks, index);
});
updateTwoHandZoom(detectedHands);
// Keep existing navigation controlled by Hand 1
stableGesture = handGestureStates[0]?.stable || "NONE";

// Display both hand states
gestureValue.textContent =
    `H1: ${handGestureStates[0].stable} | H2: ${handGestureStates[1].stable}`;

if (detectedHands.length > 0) {

   
   if (detectedHands.length === 1) {
    updateNavigationActivation();
}
    if (navigationModeActive && stableGesture === "PINCH") {

    if (!pinchTriggered) {
        handlePinchSelection();
        pinchTriggered = true;
    }

} else {
    pinchTriggered = false;
}

   // OPEN PALM — EXISTING CLIMATE NAVIGATION
if (
    navigationModeActive &&
    stableGesture === "OPEN PALM" &&
    detectedHands.length === 1
) {
    updateSwipeRecognition(detectedHands[0]);
    console.log("NAVIGATION ACTIVE — TRACKING SWIPE");

} else {
    swipeHistory = [];
    smoothedPalm = null;
}

// POINT — CONTINUOUS MAP NAVIGATION
if (
    navigationModeActive &&
    stableGesture === "POINT" &&
    detectedHands.length === 1
) {
    updatePointingMap(detectedHands[0]);
    console.log("POINTING — MAP TRACKING ACTIVE");

} else {
    previousPointPosition = null;
smoothedPanX = 0;
smoothedPanY = 0;
}

} else {

    resetGestureRecognition();
    smoothedPalm = null;

}

        message.textContent = detectedHands.length
            ? `${detectedHands.length} hand(s) detected · 21 landmarks each`
            : "Searching for hands...";
    }

    animationFrame = requestAnimationFrame(detectHands);
}

// ========================================
// START CAMERA
// ========================================

async function startTracking() {

    try {

        toggle.disabled = true;

        if (!handLandmarker) {
            await initializeHandTracking();
        }

       
message.textContent = "Requesting camera access...";

cameraStream = await navigator.mediaDevices.getUserMedia({
    video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 }
    },
    audio: false
});

video.srcObject = cameraStream;

await video.play();

running = true;
lastVideoTime = -1;

status.textContent = "ACTIVE";
status.style.color = "#4dffbd";

toggle.textContent = "STOP HAND TRACKING";

detectHands();


    } catch (error) {

        console.error("AETHERIS CV ERROR:", error);

        message.textContent = error.message;
        status.textContent = "ERROR";

        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            cameraStream = null;
        }

    } finally {
        toggle.disabled = false;
    }
}

// ========================================
// STOP CAMERA
// ========================================

function stopTracking() {

    running = false;

    if (animationFrame) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
    }

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    video.srcObject = null;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resetGestureRecognition();
    status.textContent = "OFFLINE";
    status.style.color = "#65baff";

    message.textContent = "Computer vision standby";

    toggle.textContent = "START HAND TRACKING";
}

// ========================================
// BUTTON CONTROL
// ========================================

toggle.addEventListener("click", () => {

    if (running) {
        stopTracking();
    } else {
        startTracking();
    }

});

console.log("AETHERIS CV ENGINE INITIALISED.");
