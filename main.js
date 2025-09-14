import * as THREE from 'three';
import { gsap } from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { initGlobeMarkers } from './globe-markers.js';


/**
 * ==========================================================================
 * THE TRIP - UNIFIED JAVASCRIPT
 * ==========================================================================
 * This file contains all the necessary JavaScript for the website.
 * It uses a modular approach, initializing features based on the
 * currently active page to optimize performance.
 */

class ThemeManager {
    constructor(toggleButtonId) {
        this.themeToggle = document.getElementById(toggleButtonId);
        if (this.themeToggle) this.init();
    }

    init() {
        if (localStorage.getItem('theme') === 'light') {
            document.body.classList.add('light-theme');
        }
        this.themeToggle.addEventListener('click', () => this.toggleTheme());
    }

    toggleTheme() {
        document.body.classList.toggle('light-theme');
        const isLight = document.body.classList.contains('light-theme');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
    }
}

class UIManager {
    constructor() {
        this.initScrollReveal();
        this.initTabs();
        this.initModals();
        this.initFaqs();
    }

    initScrollReveal() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1 });
        document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    }

    initTabs() {
        document.querySelectorAll('.tabs').forEach(container => {
            container.addEventListener('click', (e) => {
                if (e.target.classList.contains('tab')) {
                    container.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                    e.target.classList.add('active');
                }
            });
        });
    }

    initModals() {
        const modalOverlay = document.getElementById('payment-modal');
        if (!modalOverlay) return;

        document.querySelectorAll('[href="#payment-modal"]').forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                modalOverlay.classList.add('active');
            });
        });

        const closeModal = () => modalOverlay.classList.remove('active');
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay || e.target.closest('.modal-close-btn')) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeModal();
        });
    }

    initFaqs() {
        document.querySelectorAll('.faq-item').forEach(item => {
            item.addEventListener('toggle', () => {
                if (item.open) {
                    document.querySelectorAll('.faq-item').forEach(other => {
                        if (other !== item) other.open = false;
                    });
                }
            });
        });
    }

    showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        document.body.appendChild(notification);
        setTimeout(() => notification.classList.add('show'), 10);
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 500);
        }, 4000);
    }
}

function initLoginPage() {
    const loginForm = document.getElementById('loginForm');
    if (!loginForm) return;

    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const emailError = document.getElementById('email-error');
    const passwordError = document.getElementById('password-error');
    const passwordToggle = document.getElementById('password-toggle');

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        let isValid = true;
        emailError.textContent = ''; passwordError.textContent = '';
        emailInput.classList.remove('error'); passwordInput.classList.remove('error');

        if (emailInput.value !== 'user@example.com') {
            emailError.textContent = 'Invalid email. (Hint: user@example.com)';
            emailInput.classList.add('error'); isValid = false;
        }
        if (passwordInput.value !== 'password123') {
            passwordError.textContent = 'Incorrect password. (Hint: password123)';
            passwordInput.classList.add('error'); isValid = false;
        }
        if (isValid) window.location.href = 'index.html';
    });

    if (passwordToggle) {
        passwordToggle.addEventListener('click', () => {
            const isPassword = passwordInput.type === 'password';
            passwordInput.type = isPassword ? 'text' : 'password';
            passwordToggle.querySelector('i').classList.toggle('fa-eye');
            passwordToggle.querySelector('i').classList.toggle('fa-eye-slash');
        });
    }
}

function initItineraryPage(uiManager) {
    const builder = document.getElementById('itinerary-builder');
    if (!builder) return;

    let draggedItem = null;
    let itineraryData = {};

    const addActivityToDay = (activityEl, dayNum, dropZone) => {
        const clone = activityEl.cloneNode(true);
        clone.className = 'itinerary-item scheduled';

        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-activity';
        removeBtn.innerHTML = '<i class="fa-solid fa-times"></i>';
        removeBtn.onclick = () => removeActivityFromDay(clone, dayNum);
        clone.appendChild(removeBtn);

        const emptyMessage = dropZone.querySelector('.empty-day-message');
        if (emptyMessage) emptyMessage.remove();

        dropZone.appendChild(clone);

        itineraryData[dayNum].push({
            name: clone.querySelector('strong').textContent,
            duration: parseInt(activityEl.dataset.duration),
            cost: parseInt(activityEl.dataset.cost),
        });
        updateStats();
    };

    const removeActivityFromDay = (activityEl, dayNum) => {
        const activityName = activityEl.querySelector('strong').textContent;
        itineraryData[dayNum] = itineraryData[dayNum].filter(act => act.name !== activityName);
        activityEl.remove();

        const dropZone = document.querySelector(`.drop-zone[data-day="${dayNum}"]`);
        if (dropZone && dropZone.children.length === 0) {
            const emptyMessage = document.createElement('div');
            emptyMessage.className = 'empty-day-message';
            emptyMessage.innerHTML = '<i class="fa-solid fa-plus-circle"></i><p>Drag activities here</p>';
            dropZone.appendChild(emptyMessage);
        }

        updateStats();
    };

    const updateStats = () => {
        let totalActivities = 0, totalCost = 0, totalTime = 0;
        Object.keys(itineraryData).forEach(dayNum => {
            let dayTime = 0, dayCost = 0;
            itineraryData[dayNum].forEach(act => {
                totalActivities++; totalCost += act.cost; totalTime += act.duration;
                dayTime += act.duration; dayCost += act.cost;
            });
            const dayEl = document.querySelector(`.itinerary-day .drop-zone[data-day="${dayNum}"]`).closest('.itinerary-day');
            if (dayEl) {
                dayEl.querySelector('.day-time').textContent = `${dayTime}h`;
                dayEl.querySelector('.day-cost').textContent = `$${dayCost}`;
            }
        });
        document.getElementById('total-activities').textContent = totalActivities;
        document.getElementById('total-cost').textContent = `$${totalCost}`;
        document.getElementById('total-time').textContent = `${totalTime}h`;
    };

    const generateDays = () => {
        const duration = parseInt(document.getElementById('trip-duration').value);
        const daysContainer = document.getElementById('itinerary-days');
        daysContainer.innerHTML = '';
        itineraryData = {};
        for (let i = 1; i <= duration; i++) {
            const dayEl = document.createElement('div');
            dayEl.className = 'itinerary-day card';
            dayEl.innerHTML = `
                <div class="day-header" style="display:flex; justify-content:space-between; align-items:center;">
                    <h4><i class="fa-solid fa-calendar-day"></i> Day ${i}</h4>
                    <div class="day-stats" style="display:flex; gap:1rem;"><span class="day-time">0h</span><span class="day-cost">$0</span></div>
                </div>
                <div class="drop-zone" data-day="${i}">
                    <div class="empty-day-message"><i class="fa-solid fa-plus-circle"></i><p>Drag activities here</p></div>
                </div>`;
            daysContainer.appendChild(dayEl);
            itineraryData[i] = [];
        }
        updateStats();
    };

    builder.addEventListener('dragstart', e => {
        if (e.target.classList.contains('itinerary-item') && !e.target.classList.contains('scheduled')) {
            draggedItem = e.target;
            e.dataTransfer.effectAllowed = 'copy';
        }
    });

    builder.addEventListener('dragover', e => {
        if (e.target.closest('.drop-zone')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            const dropZone = e.target.closest('.drop-zone');
            dropZone.classList.add('drag-over');
        }
    });

    builder.addEventListener('dragleave', e => {
        const dropZone = e.target.closest('.drop-zone');
        if (dropZone) {
            dropZone.classList.remove('drag-over');
        }
    });

    builder.addEventListener('drop', e => {
        e.preventDefault();
        const dropZone = e.target.closest('.drop-zone');
        if (dropZone && draggedItem) {
            dropZone.classList.remove('drag-over');
            addActivityToDay(draggedItem, dropZone.dataset.day, dropZone);
        }
        draggedItem = null;
    });

    document.getElementById('trip-duration').addEventListener('change', generateDays);
    generateDays();
}

function initHeader() {
    const headerHtml = `
        <a href="index.html" title="Go to the homepage" class="logo" aria-label="The Trip Home">
            <i class="fa-solid fa-earth-americas" aria-hidden="true"></i>
            <h1>The Trip</h1>
        </a>
        <nav class="header-nav" role="navigation" aria-label="Main Navigation">
            <ul>
                <li><a href="index.html">Home</a></li>
                <li><a href="destination.html">Destinations</a></li>
                <li><a href="gallery.html">Gallery</a></li>
                <li><a href="blog.html">Blog</a></li>
                <li><a href="deals.html">Deals</a></li>
                <li><a href="booking.html">Book Now</a></li>
            </ul>
        </nav>
        <div class="header-right">
            <button id="theme-toggle" class="btn theme-toggle-btn" aria-label="Toggle dark/light mode">
                <i class="fa-solid fa-sun" aria-hidden="true"></i>
                <i class="fa-solid fa-moon" aria-hidden="true"></i>
            </button>
            <a href="log.html" class="btn account-btn">
                <i class="fa-regular fa-user" aria-hidden="true"></i>
                <span>Account</span>
            </a>
        </div>
    `;

    const navBarHtml = `
        <a href="itinerary-builder.html" aria-label="Itinerary Builder"><i class="fa-solid fa-pen-ruler" aria-hidden="true"></i><span>Planner</span></a>
        <a href="#hotels" aria-label="Hotels"><i class="fa-solid fa-hotel" aria-hidden="true"></i><span>Hotels</span></a>
        <a href="#trains" aria-label="Trains"><i class="fa-solid fa-train" aria-hidden="true"></i><span>Trains</span></a>
        <a href="#cabs" aria-label="Cabs"><i class="fa-solid fa-taxi" aria-hidden="true"></i><span>Cabs</span></a>
        <a href="#offers" aria-label="Offers"><i class="fa-solid fa-ellipsis" aria-hidden="true"></i><span>Offers</span></a>
    `;

    const header = document.getElementById('header');
    if (header) {
        header.innerHTML = headerHtml;
    }

    const navBar = document.getElementById('nav_bar');
    if (navBar) {
        navBar.innerHTML = navBarHtml;
    }
}


class App {
    constructor() {
        this.pageId = document.body.id;
        this.initCommon();
        this.initPageSpecific();
        this.init3DGlobe();
    }

    initCommon() {
        initHeader();
        new ThemeManager('theme-toggle');
        this.uiManager = new UIManager();
    }

    initPageSpecific() {
        switch (this.pageId) {
            case 'page-login': initLoginPage(); break;
            case 'page-itinerary': initItineraryPage(this.uiManager); break;
        }
    }

    init3DGlobe() {
        // Enhanced Scene Setup
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        const renderer = new THREE.WebGLRenderer({
            canvas: document.querySelector('#bg'),
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        camera.position.set(0, 0, 5);

        // Enhanced Lighting System
        const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
        scene.add(ambientLight);

        const sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
        sunLight.position.set(5, 3, 5);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 2048;
        sunLight.shadow.mapSize.height = 2048;
        sunLight.shadow.camera.near = 0.5;
        sunLight.shadow.camera.far = 500;
        scene.add(sunLight);

        // Rim lighting for depth
        const rimLight = new THREE.DirectionalLight(0x4a90e2, 0.3);
        rimLight.position.set(-5, 2, -5);
        scene.add(rimLight);

        // Enhanced Globe Setup
        const globeGroup = new THREE.Group();
        scene.add(globeGroup);

        const textureLoader = new THREE.TextureLoader();

        // High-quality Earth textures
        const earthMaterial = new THREE.MeshPhongMaterial({
            map: textureLoader.load('https://cdn.jsdelivr.net/npm/three@0.157.0/examples/textures/planets/earth_atmos_2048.jpg'),
            bumpMap: textureLoader.load('https://cdn.jsdelivr.net/npm/three@0.157.0/examples/textures/planets/earth_normal_2048.jpg'),
            bumpScale: 0.05,
            specularMap: textureLoader.load('https://cdn.jsdelivr.net/npm/three@0.157.0/examples/textures/planets/earth_specular_2048.jpg'),
            specular: new THREE.Color(0x333333),
            shininess: 12,
            transparent: false,
        });

        const earthGeometry = new THREE.SphereGeometry(2, 128, 128);
        const earth = new THREE.Mesh(earthGeometry, earthMaterial);
        earth.castShadow = true;
        earth.receiveShadow = true;
        globeGroup.add(earth);

        // Enhanced cloud layer
        const cloudMaterial = new THREE.MeshPhongMaterial({
            map: textureLoader.load('https://cdn.jsdelivr.net/npm/three@0.157.0/examples/textures/planets/earth_clouds_1024.png'),
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const clouds = new THREE.Mesh(new THREE.SphereGeometry(2.03, 64, 64), cloudMaterial);
        globeGroup.add(clouds);

        // Atmospheric glow effect
        const atmosphereGeometry = new THREE.SphereGeometry(2.1, 32, 32);
        const atmosphereMaterial = new THREE.ShaderMaterial({
            uniforms: {
                time: { value: 0 }
            },
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vPosition;
                void main() {
                    vNormal = normalize(normalMatrix * normal);
                    vPosition = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float time;
                varying vec3 vNormal;
                varying vec3 vPosition;
                void main() {
                    float intensity = pow(0.7 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);
                    vec3 atmosphere = vec3(0.3, 0.6, 1.0) * intensity;
                    gl_FragColor = vec4(atmosphere, intensity * 0.3);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide
        });
        const atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
        globeGroup.add(atmosphere);

        // Enhanced starfield with nebula effect
        const starVertices = [];
        const starColors = [];
        for (let i = 0; i < 15000; i++) {
            const x = (Math.random() - 0.5) * 2000;
            const y = (Math.random() - 0.5) * 2000;
            const z = (Math.random() - 0.5) * 2000;
            starVertices.push(x, y, z);

            // Vary star colors for realism
            const color = new THREE.Color();
            color.setHSL(Math.random() * 0.1 + 0.55, 0.3, Math.random() * 0.5 + 0.5);
            starColors.push(color.r, color.g, color.b);
        }

        const starGeometry = new THREE.BufferGeometry();
        starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starVertices, 3));
        starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(starColors, 3));

        const starMaterial = new THREE.PointsMaterial({
            size: 0.12,
            transparent: true,
            vertexColors: true,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: false
        });

        const stars = new THREE.Points(starGeometry, starMaterial);
        scene.add(stars);

        // Enhanced Controls
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.minDistance = 3.5;
        controls.maxDistance = 12;
        controls.enablePan = false;
        controls.maxPolarAngle = Math.PI;
        controls.minPolarAngle = 0;
        controls.autoRotate = false;
        controls.autoRotateSpeed = 0.1;

        // Initialize Enhanced Globe Markers
        const markersApi = initGlobeMarkers({
            scene,
            camera,
            renderer,
            globeGroup,
            controls,
            uiPanelCallback: (meta) => {
                showDestinationPanel(meta);
            }
        });

        // UI Panel Management
        function showDestinationPanel(destinationData) {
            // Update destination panel content
            document.getElementById('dest-name').textContent = destinationData.name;
            document.getElementById('dest-description').textContent = destinationData.summary;
            document.getElementById('dest-population').textContent = destinationData.population || 'N/A';
            document.getElementById('dest-timezone').textContent = destinationData.timezone || 'N/A';

            showPanel('ui-destination-info');
        }

        function showPanel(panelId) {
            const panels = document.querySelectorAll('.ui-panel');
            panels.forEach(panel => {
                if (panel.id === panelId) {
                    panel.style.display = 'flex';
                    gsap.fromTo(panel,
                        { opacity: 0, scale: 0.8, y: 30 },
                        { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(1.7)' }
                    );
                } else {
                    gsap.to(panel, {
                        opacity: 0,
                        scale: 0.8,
                        y: -30,
                        duration: 0.3,
                        ease: 'power2.in',
                        onComplete: () => {
                            panel.style.display = 'none';
                        }
                    });
                }
            });
        }

        // Enhanced Animation Loop
        const clock = new THREE.Clock();
        let time = 0;

        function animate() {
            const delta = clock.getDelta();
            time += delta;
            requestAnimationFrame(animate);

            // Smooth earth rotation
            earth.rotation.y += 0.0008;

            // Slightly faster cloud rotation for realism
            clouds.rotation.y += 0.0012;
            clouds.rotation.x += 0.0001;

            // Gentle star field animation
            stars.rotation.y += 0.00008;
            stars.rotation.x += 0.00003;

            // Update atmosphere shader
            if (atmosphereMaterial.uniforms.time) {
                atmosphereMaterial.uniforms.time.value = time;
            }

            // Update markers system
            if (markersApi && typeof markersApi.update === 'function') {
                markersApi.update(delta);
            }

            // Smooth camera controls
            controls.update();

            // Render the scene
            renderer.render(scene, camera);
        }

        animate();

        // Enhanced Resize Handling
        function handleResize() {
            const width = window.innerWidth;
            const height = window.innerHeight;

            camera.aspect = width / height;
            camera.updateProjectionMatrix();

            renderer.setSize(width, height);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        }

        window.addEventListener('resize', handleResize, { passive: true });

        // Performance monitoring
        let frameCount = 0;
        let lastTime = performance.now();

        function monitorPerformance() {
            frameCount++;
            const currentTime = performance.now();

            if (currentTime - lastTime >= 1000) {
                const fps = Math.round((frameCount * 1000) / (currentTime - lastTime));
                console.log(`🎯 Globe Performance: ${fps} FPS | Active Flights: ${markersApi.getActiveFlights()}`);

                // Adjust quality based on performance
                if (fps < 30 && renderer.getPixelRatio() > 1) {
                    renderer.setPixelRatio(1);
                    console.log('📊 Reduced pixel ratio for better performance');
                } else if (fps > 50 && renderer.getPixelRatio() < 2) {
                    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
                    console.log('📊 Increased pixel ratio for better quality');
                }

                frameCount = 0;
                lastTime = currentTime;
            }

            requestAnimationFrame(monitorPerformance);
        }

        // Start performance monitoring
        requestAnimationFrame(monitorPerformance);

        // UI Event Handlers
        document.getElementById('home-btn-destination')?.addEventListener('click', () => {
            markersApi.resetView();
            showPanel('ui-globe');
        });

        // Expose some globals for debugging
        window.globeDebug = {
            scene,
            camera,
            renderer,
            controls,
            markersApi,
            performance: { frameCount, lastTime }
        };

        console.log('🌍 Enhanced 3D Globe loaded with real-time flight tracking');

    }
}

document.addEventListener('DOMContentLoaded', () => new App());