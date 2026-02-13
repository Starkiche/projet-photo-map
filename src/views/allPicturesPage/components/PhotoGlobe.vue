<template>
  <div class="photo-globe-container">
    <div ref="containerRef" class="globe-viewport"></div>
    <div class="globe-info">
      <div class="photo-count">{{ photos.length }} photo{{ photos.length > 1 ? 's' : '' }}</div>
      <div class="controls-hint">
        <p>🖱️ Clic droit + Mouvement pour rotation</p>
        <p>🖱️ Roulette pour zoom</p>
        <p>📸 Clic sur un point pour voir la photo</p>
      </div>
    </div>

    <!-- Modal for photo details -->
    <div v-if="selectedPhoto" class="photo-modal" @click="selectedPhoto = null">
      <div class="photo-modal-content" @click.stop>
        <button class="close-btn" @click="selectedPhoto = null">✕</button>
        <h3>{{ selectedPhoto.title }}</h3>
        <img :src="selectedPhoto.full" :alt="selectedPhoto.title" class="photo-display" />
        <div class="photo-details">
          <p>
            <strong>Date:</strong> {{ selectedPhoto.date }} {{ selectedPhoto.time ? `- ${selectedPhoto.time}` : '' }}
          </p>
          <p><strong>Appareil:</strong> {{ selectedPhoto.cameraModel }}</p>
          <p>
            <strong>Position:</strong> {{ selectedPhoto.latitude.toFixed(4) }}, {{ selectedPhoto.longitude.toFixed(4) }}
          </p>
          <p v-if="selectedPhoto.size"><strong>Taille:</strong> {{ selectedPhoto.size }} Mo</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import type { IPhoto } from '@/interfaces/Photo'
import { loadPhotosFromAllFolders } from '@/services/photosService'

const containerRef = ref<HTMLDivElement | null>(null)
const photos = ref<IPhoto[]>([])
const selectedPhoto = ref<IPhoto | null>(null)

let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let renderer: THREE.WebGLRenderer | null = null
let globe: THREE.Mesh | null = null
const markers: Map<number, THREE.Object3D> = new Map()
let raycaster: THREE.Raycaster = new THREE.Raycaster()
let mouse: THREE.Vector2 = new THREE.Vector2()
let controls: GlobeControls | null = null

interface IGlobeControls {
  autoRotate: boolean
  autoRotateSpeed: number
  rotation: { x: number; y: number }
  enableDamping: boolean
  dampingFactor: number
}

class GlobeControls implements IGlobeControls {
  autoRotate = true
  autoRotateSpeed = 0.3
  rotation = { x: 0, y: 0 }
  enableDamping = true
  dampingFactor = 0.05
  private isDragging = false
  private previousMousePosition = { x: 0, y: 0 }

  private onMouseDown: (e: MouseEvent) => void
  private onMouseMove: (e: MouseEvent) => void
  private onMouseUp: (e: Event) => void
  private onMouseWheel: (e: WheelEvent) => void

  constructor(
    private renderer: THREE.WebGLRenderer,
    private globe: THREE.Object3D
  ) {
    this.onMouseDown = this.handleMouseDown.bind(this)
    this.onMouseMove = this.handleMouseMove.bind(this)
    this.onMouseUp = this.handleMouseUp.bind(this)
    this.onMouseWheel = this.handleMouseWheel.bind(this)

    renderer.domElement.addEventListener('mousedown', this.onMouseDown)
    renderer.domElement.addEventListener('mousemove', this.onMouseMove)
    renderer.domElement.addEventListener('mouseup', this.onMouseUp)
    renderer.domElement.addEventListener('wheel', this.onMouseWheel)
  }

  private handleMouseDown(e: MouseEvent) {
    if (e.button === 2) {
      // Right-click
      this.isDragging = true
      this.previousMousePosition = { x: e.clientX, y: e.clientY }
      this.autoRotate = false
    }
  }

  private handleMouseMove(e: MouseEvent) {
    if (this.isDragging) {
      const deltaX = e.clientX - this.previousMousePosition.x
      const deltaY = e.clientY - this.previousMousePosition.y

      this.rotation.y += deltaX * 0.005
      this.rotation.x += deltaY * 0.005

      // Limit vertical rotation
      this.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.rotation.x))

      this.previousMousePosition = { x: e.clientX, y: e.clientY }
    }
  }

  private handleMouseUp() {
    this.isDragging = false
  }

  private handleMouseWheel(e: WheelEvent) {
    e.preventDefault()
    const zoomSpeed = 1.1
    if (e.deltaY > 0) {
      camera.position.z *= zoomSpeed
    } else {
      camera.position.z /= zoomSpeed
    }
    camera.position.z = Math.max(1.3, Math.min(20, camera.position.z))
  }

  update() {
    if (!this.isDragging && this.autoRotate) {
      this.rotation.y += this.autoRotateSpeed * 0.001
    }

    this.globe.rotation.x = this.rotation.x
    this.globe.rotation.y = this.rotation.y
  }

  dispose() {
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown)
    this.renderer.domElement.removeEventListener('mousemove', this.onMouseMove)
    this.renderer.domElement.removeEventListener('mouseup', this.onMouseUp)
    this.renderer.domElement.removeEventListener('wheel', this.onMouseWheel)
  }
}

function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)

  const x = -(radius * Math.sin(phi) * Math.cos(theta))
  const z = radius * Math.sin(phi) * Math.sin(theta)
  const y = radius * Math.cos(phi)

  return new THREE.Vector3(x, y, z)
}

function createGlobe(): THREE.Mesh {
  // Create Earth globe with realistic texture
  const geometry = new THREE.SphereGeometry(1, 128, 128)

  // Load a proper Earth texture from public source
  const textureLoader = new THREE.TextureLoader()

  // Use a high-quality Earth texture
  // This is a NASA-style Earth map that's freely available
  const texture = textureLoader.load(
    'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_atmos_2048.jpg',
    undefined,
    undefined,
    () => {
      // Fallback if external texture fails
      console.log('Using fallback texture')
    }
  )

  const material = new THREE.MeshPhongMaterial({
    map: texture,
    shininess: 5,
    wireframe: false
  })
  const mesh = new THREE.Mesh(geometry, material)

  return mesh
}

function createAtmosphere(): THREE.Mesh {
  // Create atmospheric glow effect
  const geometry = new THREE.SphereGeometry(1.05, 128, 128)

  // Create vertex shader for atmosphere effect
  const vertexShader = `
    varying vec3 vertexNormal;
    void main() {
      vertexNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `

  const fragmentShader = `
    varying vec3 vertexNormal;
    void main() {
      float intensity = pow(0.7 - dot(vertexNormal, vec3(0.0, 0.0, 1.0)), 2.0);
      gl_FragColor = vec4(0.3, 0.6, 1.0, 1.0) * intensity;
    }
  `

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true
  })

  return new THREE.Mesh(geometry, material)
}

function createPhotoMarkers(group: THREE.Group) {
  console.log('Creating markers for', photos.value.length, 'photos')

  photos.value.forEach((photo, index) => {
    console.log(`Marker ${index}:`, photo.latitude, photo.longitude, photo.id)

    // Create a smaller sphere for the marker
    const markerGeometry = new THREE.SphereGeometry(0.015, 16, 16)
    const markerMaterial = new THREE.MeshBasicMaterial({
      color: 0xff6b6b,
      fog: false
    })
    const marker = new THREE.Mesh(markerGeometry, markerMaterial)

    // Position directly on globe surface (radius 1.0)
    const position = latLonToVector3(photo.latitude, photo.longitude, 1.0)
    marker.position.copy(position)
    marker.userData.photoIndex = index
    marker.userData.photoId = photo.id
    marker.userData.photo = photo
    marker.userData.baseScale = 0.015 // Store base scale for distance-based sizing

    // Add a glow effect (smaller to match)
    const glowGeometry = new THREE.SphereGeometry(0.025, 16, 16)
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xff6b6b,
      transparent: true,
      opacity: 0.5,
      fog: false
    })
    const glow = new THREE.Mesh(glowGeometry, glowMaterial)
    marker.add(glow)

    group.add(marker) // Add to group instead of scene!
    markers.set(index, marker) // Use index as unique key
    console.log(`Marker ${index} (id: ${photo.id}) added at position:`, position)
  })

  console.log('Total markers created:', markers.size)
}

function onMouseClick(event: MouseEvent) {
  if (!containerRef.value) return

  const rect = containerRef.value.getBoundingClientRect()
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)

  const markersArray = Array.from(markers.values())
  const intersects = raycaster.intersectObjects(markersArray, true)

  if (intersects.length > 0) {
    const firstIntersect = intersects[0]!
    let parent: THREE.Object3D | null = firstIntersect.object
    while (parent && parent.parent && !parent.userData.photoId) {
      parent = parent.parent
    }

    if (parent && parent.userData.photoId) {
      selectedPhoto.value = parent.userData.photo
    }
  }
}

function animate() {
  requestAnimationFrame(animate)

  if (controls) {
    controls.update()
  }

  // Update marker scales based on camera distance for constant screen size
  const cameraDistance = camera.position.length()
  markers.forEach((marker) => {
    // Make markers visible at all zoom levels
    // Scale proportionally with camera distance
    const scale = Math.max(0.5, cameraDistance * 0.15)
    marker.scale.set(scale, scale, scale)
  })

  if (renderer) {
    renderer.render(scene, camera)
  }
}

function onWindowResize() {
  if (!containerRef.value || !renderer) {
    return
  }

  const width = containerRef.value.clientWidth
  const height = containerRef.value.clientHeight

  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}

onMounted(async () => {
  if (!containerRef.value) {
    return
  }

  // Load photos
  photos.value = await loadPhotosFromAllFolders()
  console.log('Photos loaded:', photos.value.length, photos.value)

  // Initialize Three.js scene
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000814)

  const width = containerRef.value.clientWidth
  const height = containerRef.value.clientHeight

  camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000)
  camera.position.z = 2.5

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) as THREE.WebGLRenderer
  renderer.setSize(width, height)
  renderer.setPixelRatio(window.devicePixelRatio)
  containerRef.value.appendChild(renderer.domElement)

  // Add lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6)
  scene.add(ambientLight)

  // Add point light
  const pointLight = new THREE.PointLight(0xffffff, 0.8)
  pointLight.position.set(5, 3, 5)
  scene.add(pointLight)

  // Add another light for better illumination
  const frontLight = new THREE.DirectionalLight(0xffffff, 0.4)
  frontLight.position.set(1, 1, 1)
  scene.add(frontLight)

  // Create globe
  globe = createGlobe()
  const group = new THREE.Group()
  group.add(globe)

  // Add atmosphere effect
  const atmosphere = createAtmosphere()
  group.add(atmosphere)

  scene.add(group)

  // Create markers for each photo
  createPhotoMarkers(group)

  // Initialize controls
  controls = new GlobeControls(renderer, group)
  controls.autoRotate = false

  // Position the globe on London meridian + 20° north (lat: 20, lon: 0)
  controls.rotation.x = (20 * Math.PI) / 180
  controls.rotation.y = -Math.PI / 2

  // Initialize raycaster for mouse picking
  raycaster = new THREE.Raycaster()
  mouse = new THREE.Vector2()

  // Event listeners
  containerRef.value.addEventListener('click', onMouseClick)
  window.addEventListener('resize', onWindowResize)
  // Enable right-click
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault())

  // Start animation loop
  animate()
})

onUnmounted(() => {
  if (controls) {
    controls.dispose()
  }
  if (renderer) {
    renderer.dispose()
    if (containerRef.value && renderer.domElement.parentNode === containerRef.value) {
      containerRef.value.removeChild(renderer.domElement)
    }
  }
  window.removeEventListener('resize', onWindowResize)
})
</script>

<style scoped lang="scss">
.photo-globe-container {
  position: relative;
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;

  .globe-viewport {
    flex: 1;
    width: 100%;
    height: 100%;
    position: relative;
    overflow: hidden;

    canvas {
      display: block;
    }
  }

  .globe-info {
    position: absolute;
    top: 20px;
    left: 20px;
    background: rgba(0, 0, 0, 0.7);
    color: white;
    padding: 15px 20px;
    border-radius: 8px;
    font-size: 14px;
    max-width: 300px;
    backdrop-filter: blur(10px);

    .photo-count {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 10px;
    }

    .controls-hint {
      font-size: 12px;
      line-height: 1.6;
      opacity: 0.8;

      p {
        margin: 4px 0;
      }
    }
  }

  .photo-modal {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    animation: fadeIn 0.2s ease-out;

    .photo-modal-content {
      background: white;
      border-radius: 12px;
      padding: 30px;
      max-width: 600px;
      max-height: 80vh;
      overflow-y: auto;
      position: relative;
      animation: slideUp 0.3s ease-out;

      .close-btn {
        position: absolute;
        top: 15px;
        right: 15px;
        background: none;
        border: none;
        font-size: 24px;
        cursor: pointer;
        color: #666;
        transition: color 0.2s;

        &:hover {
          color: #000;
        }
      }

      h3 {
        margin: 0 0 15px 0;
        font-size: 24px;
        color: #000;
      }

      .photo-display {
        width: 100%;
        height: auto;
        border-radius: 8px;
        margin: 20px 0;
        max-height: 400px;
        object-fit: contain;
      }

      .photo-details {
        margin-top: 20px;
        padding-top: 20px;
        border-top: 1px solid #eee;

        p {
          margin: 8px 0;
          color: #333;
          font-size: 14px;

          strong {
            color: #000;
          }
        }
      }
    }
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
