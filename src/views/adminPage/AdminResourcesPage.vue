<template>
  <!-- Admin › Ressources & limites : usage de chaque service face à son plan gratuit (stockage R2,
       base Neon, serveur Render, emails Resend, site Cloudflare Pages) et stockage par utilisateur. -->
  <AdminLayout title="Ressources & limites" subtitle="Où en est Photo Map face aux plans gratuits de ses services." :icon="mdiGaugeLow">
    <div v-if="isLoading" class="resources-grid">
      <v-skeleton-loader v-for="i in 4" :key="i" type="card" height="280" class="rounded-xl" />
    </div>

    <div v-else-if="!data" class="resources-error">Impossible de charger les ressources.</div>

    <template v-else>
      <!-- Bilan -->
      <section class="resources-summary" :class="`resources-summary--${overall}`">
        <v-icon :icon="overall === 'ok' ? mdiCheckCircleOutline : mdiAlertOutline" size="32" />
        <div class="flex-grow-1">
          <div class="resources-summary__title">{{ summaryTitle }}</div>
          <div class="resources-summary__text">
            Ressource la plus utilisée : <strong>{{ worst.label }}</strong> ({{ Math.round(worst.percent) }} %). Seuils : à surveiller dès 60 %,
            critique dès 85 %.
          </div>
        </div>
        <button type="button" class="resources-refresh" :disabled="isRefreshing" @click="load(true)">
          <v-icon :icon="mdiRefresh" size="18" :class="{ 'resources-refresh--spin': isRefreshing }" />
          Actualiser
        </button>
      </section>

      <!-- Stockage des photos : Cloudflare R2 -->
      <AdminProviderCard
        name="Cloudflare R2"
        plan="Payant au-delà de 10 Go"
        role="Stockage de toutes les photos et images"
        :icon="mdiCloudOutline"
        color="#f38020"
        :dashboard-url="data.limits.r2.dashboardUrl"
        :pricing-url="data.limits.r2.pricingUrl"
        :purpose="USAGE_TEXTS.r2.purpose"
        :usages="USAGE_TEXTS.r2.usages"
        class="mb-4"
      >
        <div v-if="data.r2" class="r2-layout">
          <AdminGauge label="Stockage" :used="data.r2.payloadSizeBytes" :limit="data.limits.r2.storageBytes" :size="150" />
          <div class="r2-details">
            <AdminMeter
              label="Écritures ce mois (Class A)"
              :icon="mdiUpload"
              :used="data.r2.classARequests"
              :limit="data.limits.r2.classAPerMonth"
              hint="Envois, copies, suppressions, listes d'objets."
            />
            <AdminMeter
              label="Lectures ce mois (Class B)"
              :icon="mdiDownload"
              :used="data.r2.classBRequests"
              :limit="data.limits.r2.classBPerMonth"
              hint="Affichage et téléchargement des photos. Le trafic sortant est gratuit."
            />
            <div class="facts">
              <div class="fact">
                <span class="fact__value">{{ formatNumber(data.r2.objectCount) }}</span>
                <span class="fact__label">fichiers stockés</span>
              </div>
              <div class="fact">
                <span class="fact__value">{{ formatBytes(averageObjectBytes) }}</span>
                <span class="fact__label">par fichier en moyenne</span>
              </div>
              <div class="fact">
                <span class="fact__value">{{ remainingPhotosLabel }}</span>
                <span class="fact__label">photos avant les 10 Go (estimation)</span>
              </div>
            </div>
          </div>
        </div>
        <v-alert
          v-else
          type="info"
          variant="tonal"
          rounded="lg"
          density="compact"
          class="mb-3"
          :text="data.cfConfigured ? 'Données R2 indisponibles pour le moment.' : 'Ajoutez CF_API_TOKEN (et R2_ACCOUNT_ID / R2_BUCKET_NAME) côté serveur pour mesurer R2.'"
        />
        <!-- Pas un plan gratuit bloqué à la limite : R2 continue de stocker et facture le dépassement. -->
        <v-alert :type="r2NearLimit ? 'warning' : 'info'" variant="tonal" rounded="lg" density="compact" class="mt-4">
          <strong>Au-delà des limites gratuites, Cloudflare facture</strong> : rien n'est bloqué, le dépassement est payant. Chaque Go
          entamé au-dessus de 10 Go coûte environ 0,02 $ par mois, soit à peu près 1,85 $ par mois pour 100 Go de plus. Le stockage facturé
          est la moyenne du mois, pas la valeur du jour. Écritures : 4,50 $ par million au-delà de 1 M ; lectures : 0,36 $ par million au-delà
          de 10 M. Tarifs relevés le 31 décembre 2026.
        </v-alert>
      </AdminProviderCard>

      <div class="resources-grid">
        <!-- Neon -->
        <AdminProviderCard
          name="Neon"
          role="Base de données PostgreSQL"
          :icon="mdiDatabaseOutline"
          color="#12b886"
          :dashboard-url="data.limits.neon.dashboardUrl"
          :pricing-url="data.limits.neon.pricingUrl"
          :purpose="USAGE_TEXTS.neon.purpose"
          :usages="USAGE_TEXTS.neon.usages"
        >
          <div class="split">
            <AdminGauge label="Stockage" :used="data.neon.dbSizeBytes" :limit="data.limits.neon.storageBytes" :size="120" />
            <div class="tables">
              <div class="tables__title">Tables les plus lourdes</div>
              <div v-for="t in data.neon.tables" :key="t.name" class="tables__row">
                <div class="tables__bar" :style="{ width: `${(t.sizeBytes / maxTableBytes) * 100}%` }" />
                <span class="tables__name">{{ t.name }}</span>
                <span class="tables__size">{{ formatBytes(t.sizeBytes) }}</span>
              </div>
            </div>
          </div>
          <p class="note">Les heures de calcul ne sont pas mesurables ici : voir la console Neon.</p>
        </AdminProviderCard>

        <!-- Render -->
        <AdminProviderCard
          name="Render"
          role="Serveur (API)"
          :icon="mdiServerOutline"
          color="#7c5cff"
          :dashboard-url="data.limits.render.dashboardUrl"
          :pricing-url="data.limits.render.pricingUrl"
          :purpose="USAGE_TEXTS.render.purpose"
          :usages="USAGE_TEXTS.render.usages"
        >
          <AdminMeter
            label="Mémoire du serveur"
            :icon="mdiMemory"
            kind="bytes"
            :used="data.render.rssBytes"
            :limit="data.limits.render.ramBytes"
            hint="Mesurée à l'instant. Au-delà de la limite, Render redémarre le serveur."
          />
          <div class="facts">
            <div class="fact">
              <span class="fact__value">{{ formatDuration(data.render.uptimeSeconds) }}</span>
              <span class="fact__label">depuis le dernier réveil</span>
            </div>
            <div class="fact">
              <span class="fact__value">{{ data.limits.render.sleepAfterMinutes }} min</span>
              <span class="fact__label">d'inactivité avant la mise en veille</span>
            </div>
            <div class="fact">
              <span class="fact__value">{{ formatNumber(data.limits.render.instanceHoursPerMonth) }} h</span>
              <span class="fact__label">d'instance gratuites par mois</span>
            </div>
          </div>
          <p class="note">
            La mise en veille explique l'écran « Le serveur est en cours de démarrage » (environ 30 s). Un seul service tourne : les
            750 h mensuelles couvrent un mois entier. UptimeRobot (ci-dessous) l'empêche de s'endormir.
          </p>
        </AdminProviderCard>

        <!-- UptimeRobot : ping du serveur pour qu'il ne s'endorme pas -->
        <AdminProviderCard
          name="UptimeRobot"
          role="Réveil du serveur (ping régulier)"
          :icon="mdiHeartPulse"
          color="#3bd671"
          dashboard-url="https://dashboard.uptimerobot.com/monitors"
          pricing-url="https://uptimerobot.com/pricing/"
          :purpose="USAGE_TEXTS.uptimerobot.purpose"
          :usages="USAGE_TEXTS.uptimerobot.usages"
        >
          <!-- Preuve que le ping marche : le serveur est réveillé depuis plus longtemps que le délai de veille. -->
          <div class="fact fact--row" :class="pingWorking ? 'ping-status--ok' : 'ping-status--unknown'">
            <v-icon :icon="pingWorking ? mdiCheckCircleOutline : mdiClockOutline" size="20" class="fact__icon" />
            <span v-if="pingWorking">
              <strong>Le ping fonctionne</strong> : serveur éveillé sans interruption depuis {{ formatDuration(data.render.uptimeSeconds) }}.
            </span>
            <span v-else>
              Serveur réveillé il y a {{ formatDuration(data.render.uptimeSeconds) }} : revenez dans un moment pour vérifier qu'il ne se
              rendort pas.
            </span>
          </div>
          <div class="facts">
            <div class="fact">
              <span class="fact__value">{{ PING.intervalMinutes }} min</span>
              <span class="fact__label">entre deux pings</span>
            </div>
            <div class="fact">
              <span class="fact__value fact__value--small">/health</span>
              <span class="fact__label">route appelée (sans base de données)</span>
            </div>
            <div class="fact">
              <span class="fact__value">0 €</span>
              <span class="fact__label">offre gratuite (1 moniteur utilisé sur {{ PING.freeMonitors }})</span>
            </div>
          </div>
          <p class="note">
            Moniteur HTTP(s) sur {{ PING.url }}. Une alerte par e-mail est envoyée si le serveur ne répond plus (panne, redémarrage
            qui échoue).
          </p>
        </AdminProviderCard>

        <!-- Resend -->
        <AdminProviderCard
          name="Resend"
          role="Emails (inscription, mot de passe oublié)"
          :icon="mdiEmailOutline"
          color="#3b82f6"
          :dashboard-url="data.limits.resend.dashboardUrl"
          :pricing-url="data.limits.resend.pricingUrl"
          :purpose="USAGE_TEXTS.resend.purpose"
          :usages="USAGE_TEXTS.resend.usages"
        >
          <AdminMeter label="Ce mois-ci" :icon="mdiCalendarMonthOutline" :used="data.resend.sentThisMonth" :limit="data.limits.resend.emailsPerMonth" />
          <AdminMeter label="Dernières 24 h" :icon="mdiClockOutline" :used="data.resend.sentLast24h" :limit="data.limits.resend.emailsPerDay" />
          <p class="note">
            {{ data.resend.configured ? 'Comptés depuis la mise en place de ce suivi.' : 'RESEND_API_KEY absente : les emails ne sont pas envoyés (liens affichés dans les logs du serveur).' }}
          </p>
        </AdminProviderCard>

        <!-- Cloudflare Pages -->
        <AdminProviderCard
          name="Cloudflare Pages"
          role="Site web et statistiques de visites"
          :icon="mdiWeb"
          color="#f6821f"
          :dashboard-url="data.limits.pages.dashboardUrl"
          :pricing-url="data.limits.pages.pricingUrl"
          :purpose="USAGE_TEXTS.pages.purpose"
          :usages="USAGE_TEXTS.pages.usages"
        >
          <template v-if="data.pages.buildsThisMonth !== null">
            <AdminMeter
              label="Builds ce mois-ci"
              :icon="mdiHammerWrench"
              :used="data.pages.buildsThisMonth"
              :limit="data.limits.pages.buildsPerMonth"
              hint="Chaque push sur GitHub (main ou autre branche) en consomme un, compté depuis le 1er du mois."
            />
            <div class="facts">
              <div class="fact">
                <span class="fact__value fact__value--small">{{ data.pages.project }}</span>
                <span class="fact__label">projet Pages</span>
              </div>
              <div class="fact">
                <span class="fact__value">{{ formatNumber(data.pages.directUploadsThisMonth) }}</span>
                <span class="fact__label">envois directs ce mois (sans build)</span>
              </div>
              <div class="fact">
                <span class="fact__value fact__value--small">{{ lastDeploymentLabel }}</span>
                <span class="fact__label">dernier déploiement</span>
              </div>
            </div>
          </template>
          <div v-else class="fact fact--row">
            <v-icon :icon="mdiHammerWrench" size="20" class="fact__icon" />
            <span>
              <strong>{{ data.limits.pages.buildsPerMonth }} builds par mois</strong> : chaque push sur GitHub en consomme un.
              <template v-if="!data.pages.configured">
                Pour suivre le compteur : permission « Cloudflare Pages : Read » sur CF_API_TOKEN et variable CF_PAGES_PROJECT côté
                serveur.
              </template>
              <template v-else>Compteur indisponible ({{ data.pages.error }}) : vérifiez la permission du jeton et le nom du projet.</template>
            </span>
          </div>
          <div class="fact fact--row">
            <v-icon :icon="mdiInfinity" size="20" class="fact__icon" />
            <span><strong>Visites et bande passante illimitées</strong> sur le plan gratuit.</span>
          </div>
        </AdminProviderCard>
      </div>

      <!-- Stockage par utilisateur -->
      <section class="admin-card mt-4">
        <div class="admin-card__head">
          <span class="admin-card__icon"><v-icon :icon="mdiAccountGroupOutline" size="20" /></span>
          <div class="flex-grow-1">
            <h2 class="admin-card__title">Répartition du stockage</h2>
            <div class="admin-card__subtitle">
              Quota par compte : {{ formatBytes(data.app.freeQuotaMb * 1024 * 1024) }} (gratuit) ou {{ formatBytes(data.app.premiumQuotaMb * 1024 * 1024) }} (Premium) · {{ formatNumber(data.app.photoCount) }} photos,
              {{ formatBytes(data.app.photosMb * 1024 * 1024) }} envoyés au total pour {{ formatNumber(data.app.userCount) }} utilisateurs
            </div>
          </div>
        </div>
        <!-- Réellement stocké = chez les utilisateurs + chez aucun utilisateur (même mesure). -->
        <div v-if="data.app.storage" class="storage-compare">
          <div class="storage-compare__item storage-compare__item--real">
            <span class="storage-compare__label">Réellement stocké sur R2</span>
            <span class="storage-compare__value">{{ formatBytes(data.app.storage.totalBytes) }}</span>
          </div>
          <span class="storage-compare__sign">=</span>
          <div class="storage-compare__item">
            <span class="storage-compare__label">Chez les utilisateurs ({{ shareOfStorage(data.app.storage.usersBytes) }})</span>
            <span class="storage-compare__value">{{ formatBytes(data.app.storage.usersBytes) }}</span>
          </div>
          <span class="storage-compare__sign">+</span>
          <div class="storage-compare__item">
            <span class="storage-compare__label">Chez aucun utilisateur ({{ shareOfStorage(unassignedBytes) }})</span>
            <span class="storage-compare__value">{{ formatBytes(unassignedBytes) }}</span>
          </div>
        </div>
        <p v-if="data.app.storage" class="pm-text-xs text-medium-emphasis mb-3">
          {{ formatNumber(data.app.storage.fileCount) }} fichiers, mesurés le {{ storageMeasuredLabel }}
        </p>
        <p v-else class="pm-text-sm text-warning mb-3">
          Le stockage R2 n'a pas pu être mesuré : les chiffres par utilisateur viennent de la dernière mesure enregistrée.
        </p>
        <p class="users-usage__explain">
          Limite propre à Photo Map (pas celle d'un fournisseur) : chaque compte peut <strong>stocker</strong> 10 Go sur R2, 50 Go en Premium. Le quota
          compte la place réellement occupée : pour chaque photo de ses albums, le fichier d'origine (photo de téléphone : 3 à 6 Mo), la
          version réduite pour l'affichage (0,2 à 0,5 Mo), la version retouchée et la vidéo s'il y en a ; plus les photos des adresses qu'il a
          créées. Les photos envoyées avant la conservation des originaux ne comptent que leur version réduite. Mesure faite en listant R2 au
          démarrage du serveur, toutes les heures et 2 min après un ajout : en attendant, une nouvelle photo compte pour la taille du fichier
          envoyé. Le reste (miniatures, profils, lieux, Défi…) est détaillé plus bas. Ce qui consomme : ajouter des photos (aussi dans un album partagé), en copier vers un
          autre album, dupliquer un album, retoucher, ajouter des photos à une adresse. Supprimer des photos libère la place.
        </p>
        <h3 class="storage-part">Chez les utilisateurs</h3>
        <div class="users-usage">
          <div v-for="u in usersWithStorage" :key="u.username" class="users-usage__row">
            <router-link :to="{ name: RouteName.USER_PROFILE, params: { username: u.username } }" class="users-usage__who">
              <v-avatar size="34" color="primary">
                <v-img alt="" v-if="u.avatarUrl" :src="u.avatarUrl" cover />
                <span v-else class="font-weight-bold text-white">{{ (u.displayName || u.username).charAt(0).toUpperCase() }}</span>
              </v-avatar>
              <span class="users-usage__name">{{ u.displayName || u.username }}<small>{{ formatNumber(u.photoCount) }} photos</small></span>
            </router-link>
            <AdminMeter
              class="users-usage__meter"
              label="Stocké"
              kind="bytes"
              :used="u.usedMb * 1024 * 1024"
              :limit="u.quotaMb * 1024 * 1024"
            />
          </div>
        </div>
        <p v-if="emptyAccountCount" class="pm-text-sm text-medium-emphasis mt-3 mb-0">
          {{ formatNumber(emptyAccountCount) }} {{ emptyAccountCount > 1 ? "comptes n'ont" : "compte n'a" }} rien stocké.
        </p>

        <template v-if="data.app.storage">
          <h3 class="storage-part mt-6">Chez aucun utilisateur</h3>
          <ul class="unassigned">
            <li v-for="part in data.app.storage.unassigned" :key="part.category" class="unassigned__row">
              <span class="unassigned__name">
                {{ UNASSIGNED_LABELS[part.category].label }}
                <small>{{ UNASSIGNED_LABELS[part.category].detail }}</small>
              </span>
              <span class="unassigned__size">
                {{ formatBytes(part.bytes) }}
                <small>{{ formatNumber(part.files) }} {{ part.files > 1 ? 'fichiers' : 'fichier' }}</small>
              </span>
            </li>
          </ul>
        </template>
      </section>

      <!-- Risque de confidentialité connu et accepté (bucket R2 public) : rien n'est fait pour l'instant. -->
      <section class="admin-card mt-4">
        <div class="admin-card__head">
          <span class="admin-card__icon admin-card__icon--warning"><v-icon :icon="mdiShieldAlertOutline" size="20" /></span>
          <div class="flex-grow-1">
            <h2 class="admin-card__title">Confidentialité des photos : un risque connu</h2>
            <div class="admin-card__subtitle">Accepté pour l'instant, rien n'est fait. À garder en tête.</div>
          </div>
        </div>
        <div class="privacy-risk">
          <div class="privacy-risk__block">
            <h3 class="privacy-risk__title">Comment les photos sont rangées</h3>
            <p>
              Toutes les images de Photo Map (photos d'albums, photos de profil, couvertures…) sont stockées chez Cloudflare R2, une sorte de
              grand disque dur en ligne. Chaque image y a sa propre adresse web, par exemple
              <code>https://pub-….r2.dev/photos/voyages/japon/3f9c…a81e.webp</code>. Cette adresse ouvre l'image pour
              <strong>n'importe qui la possède</strong>, sans connexion ni vérification.
            </p>
          </div>
          <div class="privacy-risk__block">
            <h3 class="privacy-risk__title">Qui décide qui voit quoi</h3>
            <p>
              C'est l'application qui applique les réglages « Public », « Abonnés » ou « Privé » : elle ne donne l'adresse d'une photo qu'aux
              personnes qui ont le droit de la voir. Mais une fois l'adresse donnée, le fichier lui-même ne vérifie plus rien.
            </p>
          </div>
          <div class="privacy-risk__block">
            <h3 class="privacy-risk__title">Ce qui protège</h3>
            <ul>
              <li>Les adresses sont <strong>impossibles à deviner</strong> : chaque fichier porte un nom tiré au hasard (des milliards de milliards de combinaisons).</li>
              <li>Il est <strong>impossible de lister</strong> le contenu du stockage : on ne peut ouvrir un fichier que si on connaît son adresse exacte.</li>
              <li>Un inconnu qui n'a jamais vu une photo ne peut donc pas tomber dessus.</li>
            </ul>
          </div>
          <div class="privacy-risk__block privacy-risk__block--risk">
            <h3 class="privacy-risk__title">Le risque : une adresse obtenue un jour reste valable pour toujours</h3>
            <ul>
              <li>Une photo publique que son auteur passe ensuite en privé : ceux qui l'ont vue avant peuvent encore l'ouvrir s'ils ont gardé l'adresse (historique du navigateur, lien copié).</li>
              <li>Un abonné retiré, ou un membre qui quitte un album partagé, garde l'accès aux photos qu'il a déjà vues.</li>
              <li>Un lien d'image copié et envoyé à quelqu'un d'autre fonctionne pour cette personne aussi.</li>
            </ul>
            <p class="mb-0">Changer la visibilité d'une photo ne modifie que la base de données : le fichier garde la même adresse.</p>
          </div>
          <div class="privacy-risk__block">
            <h3 class="privacy-risk__title">Si un jour il faut corriger</h3>
            <ol>
              <li><strong>Changer l'adresse d'une photo quand elle devient privée</strong> (copie sous un nouveau nom, suppression de l'ancien) : les anciens liens cessent de fonctionner. Assez simple.</li>
              <li><strong>Remplacer l'adresse <code>r2.dev</code> par un domaine à soi</strong> (ex. <code>img.photomap.fr</code>) : recommandé par Cloudflare en production, gratuit, et nécessaire pour la solution suivante.</li>
              <li><strong>Rendre le stockage privé</strong> et vérifier les droits à chaque affichage : seule protection complète, mais gros chantier.</li>
            </ol>
          </div>
        </div>
      </section>

      <p class="resources-footnote">
        Limites des plans gratuits relevées le {{ checkedAtLabel }}. Les fournisseurs peuvent les faire évoluer : vérifiez-les avec les
        liens « Limites du plan ».
      </p>
    </template>
  </AdminLayout>
</template>

<script setup lang="ts">
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { type UnassignedStorageCategory, getAdminResources, type AdminResources } from '@/services/adminResourcesService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiAccountGroupOutline,
  mdiAlertOutline,
  mdiCalendarMonthOutline,
  mdiCheckCircleOutline,
  mdiClockOutline,
  mdiCloudOutline,
  mdiDatabaseOutline,
  mdiDownload,
  mdiEmailOutline,
  mdiGaugeLow,
  mdiHammerWrench,
  mdiHeartPulse,
  mdiInfinity,
  mdiMemory,
  mdiRefresh,
  mdiServerOutline,
  mdiShieldAlertOutline,
  mdiUpload,
  mdiWeb
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { formatBytes, formatDuration, formatNumber, usageLevel, type UsageLevel } from './adminFormat'
import AdminGauge from './components/AdminGauge.vue'
import AdminLayout from './components/AdminLayout.vue'
import AdminMeter from './components/AdminMeter.vue'
import AdminProviderCard from './components/AdminProviderCard.vue'

const authStore = useAuthStore()
const { homeRoute } = useHomeRoute()

const data = ref<AdminResources | null>(null)
const isLoading = ref(true)
const isRefreshing = ref(false)

const load = async (refresh = false) => {
  if (refresh) isRefreshing.value = true
  try {
    data.value = await getAdminResources()
  } catch {
    if (!refresh) data.value = null
  } finally {
    isLoading.value = false
    isRefreshing.value = false
    useLoaderStore().hide()
  }
}

onMounted(() => {
  if (!authStore.isAdmin) {
    router.push(homeRoute())
    return
  }
  load()
})

// Usage de chaque ressource mesurée, pour le bilan.
const usages = computed(() => {
  const d = data.value
  if (!d) return []
  const list = [
    { label: 'base de données Neon', percent: (d.neon.dbSizeBytes / d.limits.neon.storageBytes) * 100 },
    { label: 'mémoire du serveur', percent: (d.render.rssBytes / d.limits.render.ramBytes) * 100 },
    { label: 'emails du mois', percent: (d.resend.sentThisMonth / d.limits.resend.emailsPerMonth) * 100 },
    { label: 'emails du jour', percent: (d.resend.sentLast24h / d.limits.resend.emailsPerDay) * 100 },
    { label: 'builds du site', percent: ((d.pages.buildsThisMonth ?? 0) / d.limits.pages.buildsPerMonth) * 100 }
  ]
  if (d.r2) {
    list.push(
      { label: 'stockage R2', percent: ((d.r2.payloadSizeBytes ?? 0) / d.limits.r2.storageBytes) * 100 },
      { label: 'écritures R2', percent: (d.r2.classARequests / d.limits.r2.classAPerMonth) * 100 },
      { label: 'lectures R2', percent: (d.r2.classBRequests / d.limits.r2.classBPerMonth) * 100 }
    )
  }
  return list.map((u) => ({ ...u, percent: Math.min(100, u.percent) }))
})
const worst = computed(() => usages.value.reduce((a, b) => (b.percent > a.percent ? b : a), { label: '—', percent: 0 }))
const overall = computed<UsageLevel>(() => usageLevel(worst.value.percent))
const summaryTitle = computed(() => {
  const watch = usages.value.filter((u) => usageLevel(u.percent) === 'watch').length
  const critical = usages.value.filter((u) => usageLevel(u.percent) === 'critical').length
  if (critical) return `${critical} ressource${critical > 1 ? 's' : ''} proche${critical > 1 ? 's' : ''} de la limite`
  if (watch) return `${watch} ressource${watch > 1 ? 's' : ''} à surveiller`
  return 'Tout est au vert'
})

const averageObjectBytes = computed(() => {
  const r2 = data.value?.r2
  return r2?.objectCount && r2.payloadSizeBytes ? r2.payloadSizeBytes / r2.objectCount : null
})
// Place moyenne occupée par une photo (original + version d'affichage, depuis la conservation des
// originaux) : approximation, R2 contient aussi quelques autres images.
const remainingPhotosLabel = computed(() => {
  const d = data.value
  if (!d?.r2?.payloadSizeBytes || !d.app.photoCount) return '—'
  const remaining = Math.max(0, d.limits.r2.storageBytes - d.r2.payloadSizeBytes) / (d.r2.payloadSizeBytes / d.app.photoCount)
  return `≈ ${formatNumber(Math.floor(remaining))}`
})

const lastDeploymentLabel = computed(() => {
  const last = data.value?.pages.lastDeploymentAt
  return last ? new Date(last).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
})

// À quoi sert chaque service et ce qui consomme ses limites (volet « Ce qui consomme »).
// Ping du serveur (UptimeRobot) : réglage du moniteur, à tenir à jour si on le change.
const PING = { url: 'https://photo-map-api.onrender.com/health', intervalMinutes: 10, freeMonitors: 50 }
// Éveillé depuis plus que le délai de veille (+ marge) : les pings le gardent bien réveillé.
const pingWorking = computed(() => !!data.value && data.value.render.uptimeSeconds > (data.value.limits.render.sleepAfterMinutes + 5) * 60)

const USAGE_TEXTS = {
  uptimerobot: {
    purpose:
      "Service extérieur qui appelle le serveur toutes les 10 minutes : Render endort le serveur gratuit après 15 min sans requête, et le premier visiteur attendait alors ~30 s (écran « Le serveur est en cours de démarrage »).",
    usages: [
      {
        label: 'Route /health',
        detail: "Répond « ok » sans toucher à la base : le ping garde le serveur éveillé sans consommer d'heures de calcul Neon."
      },
      {
        label: "Heures d'instance Render",
        detail:
          "Serveur allumé en permanence : ~744 h par mois, sous les 750 h gratuites tant qu'il n'y a qu'un service gratuit sur le compte Render."
      },
      {
        label: 'Alertes',
        detail: "E-mail si le serveur ne répond plus. L'historique (temps de réponse, incidents) est sur le tableau de bord UptimeRobot."
      }
    ]
  },
  r2: {
    purpose:
      "Stocke tous les fichiers images : photos des albums (fichier d'origine tel qu'envoyé, plus une version réduite en WebP pour l'affichage), copies des photos du Défi, captures du centre d'aide, photos de profil et de couverture, photos des adresses.",
    usages: [
      {
        label: 'Stockage (Go)',
        detail:
          'Chaque photo ajoutée, chaque copie (Copier vers un album, Dupliquer un album), les 5 copies du Défi chaque jour, les photos de profil et captures. Supprimer libère la place.'
      },
      {
        label: 'Écritures (Class A)',
        detail:
          "2 par photo envoyée (original + version d'affichage), autant par copie, 1 par photo de profil / capture d'aide. Les suppressions sont gratuites, mais lister un dossier (suppression d'une adresse) en compte une."
      },
      {
        label: 'Lectures (Class B)',
        detail:
          "1 par affichage d'une photo pas encore en cache dans le navigateur, 1 par original téléchargé (photo seule ou ZIP d'un album, 1 par photo), 1 par photo lue par le serveur (photo du Défi, ouverture dans l'éditeur). Le trafic sortant est gratuit."
      }
    ]
  },
  neon: {
    purpose:
      "Base de données : comptes, albums, informations des photos (pas les fichiers), notes, adresses, likes, commentaires, notifications, Défi, centre d'aide, visites.",
    usages: [
      {
        label: 'Stockage',
        detail:
          'Chaque ligne enregistrée. Les plus grosses tables grossissent avec l’activité : pages vues (une ligne par page consultée), notifications, photos, réponses du Défi.'
      },
      {
        label: 'Heures de calcul',
        detail: 'Comptées tant que la base reçoit des requêtes ; elle se met en pause après quelques minutes sans activité, en même temps que le serveur.'
      }
    ]
  },
  render: {
    purpose:
      "Serveur (API) : toutes les actions de l'appli passent par lui (connexion, albums, envoi et conversion des photos, ZIP, Défi, notifications…).",
    usages: [
      {
        label: 'Mémoire (512 Mo)',
        detail:
          "La vraie limite quand il y a du monde : pics pendant l'envoi de photos (conversion de chaque image), la création d'un ZIP et la conversion en JPEG, surtout si plusieurs personnes le font en même temps. Au-delà, le serveur redémarre. Les photos partent par lots pour rester sous la limite."
      },
      {
        label: "Heures d'instance (750 h / mois)",
        detail:
          "Temps pendant lequel le serveur est allumé, quel que soit le nombre de visiteurs (un seul serveur partagé par tous : 10 personnes pendant 1 h = 1 h). Un mois compte au plus 744 h : un seul service gratuit ne peut pas dépasser 750 h. Seul un 2e service gratuit sur le compte partagerait ce quota. Veille après 15 min sans requête, réveil à la visite suivante (écran « Le serveur est en cours de démarrage »)."
      },
      {
        label: 'Bande passante sortante',
        detail: "Réponses de l'API et images relayées par le serveur (Défi, JPEG, ZIP). Les photos des albums sont servies directement par R2."
      }
    ]
  },
  resend: {
    purpose: 'Envoi des emails automatiques de Photo Map.',
    usages: [
      { label: 'Inscription', detail: "1 email de confirmation par inscription (et par nouvel envoi du lien)." },
      { label: 'Mot de passe oublié', detail: '1 email par demande de réinitialisation.' },
      { label: 'Limites', detail: '100 emails par jour et 3 000 par mois : au-delà, les envois échouent jusqu’à la remise à zéro.' }
    ]
  },
  pages: {
    purpose: 'Héberge le site (pages, scripts, styles) et mesure les visites (Web Analytics).',
    usages: [
      {
        label: 'Builds (500 / mois)',
        detail: 'Chaque push sur GitHub reconstruit le site : 1 build, sur main comme sur une autre branche (prévisualisation).'
      },
      { label: 'Visites et bande passante', detail: 'Illimitées : afficher le site ne consomme aucun quota.' }
    ]
  }
}

// Répartition du stockage : chaque utilisateur, puis ce qui n'est chez aucun utilisateur.
const UNASSIGNED_LABELS: Record<UnassignedStorageCategory, { label: string; detail: string }> = {
  thumbs: { label: 'Miniatures', detail: "Petites versions des photos, des couvertures d'albums et des adresses" },
  challenges: { label: 'Copies du Défi', detail: 'Photos tirées pour les défis, copiées à part' },
  places: { label: 'Photos des lieux', detail: 'Images ajoutées aux lieux' },
  orphans: { label: 'Fichiers non rattachés', detail: "Dans un dossier d'album ou d'adresse, mais liés à aucune photo ni adresse : restes probables" },
  profiles: { label: 'Images de profil', detail: 'Avatars, couvertures et photos de bio' },
  trips: { label: 'Fichiers du planificateur', detail: 'Billets et réservations' },
  site: { label: 'Images du site', detail: "Fonds, tutoriels et centre d'aide" },
  other: { label: 'Autres', detail: 'Emplacement inconnu : à vérifier' }
}
// Stockage R2 proche des 10 Go gratuits (ou au-dessus) : le rappel sur la facturation passe en alerte.
const r2NearLimit = computed(() => {
  const d = data.value
  return !!d?.r2?.payloadSizeBytes && usageLevel((d.r2.payloadSizeBytes / d.limits.r2.storageBytes) * 100) === 'critical'
})
const unassignedBytes = computed(() => (data.value?.app.storage?.unassigned ?? []).reduce((sum, part) => sum + part.bytes, 0))
const usersWithStorage = computed(() => (data.value?.app.users ?? []).filter((u) => u.usedMb > 0))
const emptyAccountCount = computed(() => (data.value?.app.users.length ?? 0) - usersWithStorage.value.length)
const shareOfStorage = (bytes: number) => {
  const total = data.value?.app.storage?.totalBytes
  return total ? `${((bytes / total) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` : '—'
}
const storageMeasuredLabel = computed(() => {
  const at = data.value?.app.storage?.measuredAt
  return at ? new Date(at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : ''
})

const maxTableBytes = computed(() => Math.max(1, ...(data.value?.neon.tables.map((t) => t.sizeBytes) ?? [1])))
const checkedAtLabel = computed(() =>
  data.value ? new Date(data.value.checkedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
)
</script>

<style scoped>
.resources-error {
  padding: 40px 0;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.resources-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
  padding: 16px 20px;
  border-radius: var(--pm-radius-xl);
}

.resources-summary--ok {
  background: rgba(var(--v-theme-success), var(--pm-alpha-12));
  color: rgb(var(--v-theme-success));
}

.resources-summary--watch {
  background: rgba(var(--v-theme-warning), var(--pm-alpha-12));
  color: rgb(var(--v-theme-warning));
}

.resources-summary--critical {
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  color: rgb(var(--v-theme-error));
}

.resources-summary__title {
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.resources-summary__text {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.resources-refresh {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.resources-refresh--spin {
  animation: resources-spin 0.9s linear infinite;
}

@keyframes resources-spin {
  to {
    transform: rotate(360deg);
  }
}

.resources-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1023px) {
  .resources-grid {
    grid-template-columns: 1fr;
  }
}

.r2-layout {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 28px;
}

@media (max-width: 559px) {
  .r2-layout {
    grid-template-columns: 1fr;
    justify-items: center;
  }

  .r2-details {
    width: 100%;
  }
}

.r2-details {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.split {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 20px;
}

@media (max-width: 500px) {
  .split {
    grid-template-columns: 1fr;
    justify-items: center;
  }

  .tables {
    width: 100%;
  }
}

.tables__title {
  margin-bottom: 6px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.tables__row {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
  padding: 5px 8px;
  overflow: hidden;
  border-radius: var(--pm-radius-sm);
  font-size: var(--pm-text-sm);
}

.tables__bar {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: var(--pm-radius-sm);
  background: rgba(18, 184, 134, 0.14);
}

.tables__name,
.tables__size {
  position: relative;
}

.tables__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tables__size {
  font-weight: 700;
  white-space: nowrap;
}

.facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.facts--column {
  grid-template-columns: 1fr;
}

.fact {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.fact--row {
  flex-direction: row;
  align-items: center;
  gap: 12px;
  font-size: var(--pm-text-md);
}

.fact__icon {
  color: rgb(var(--v-theme-primaryText));
}

.fact__value {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.fact__value--small {
  overflow: hidden;
  font-size: var(--pm-text-md);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fact__label {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.note {
  margin: 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-card {
  padding: 20px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-md);
}

.admin-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.admin-card__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.admin-card__title {
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.admin-card__subtitle {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.users-usage {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.users-usage__row {
  display: grid;
  grid-template-columns: minmax(160px, 240px) minmax(0, 1fr);
  align-items: center;
  gap: 16px;
}

@media (max-width: 559px) {
  .users-usage__row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}

.users-usage__who {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.users-usage__name {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  font-weight: 700;
  font-size: var(--pm-text-md);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.users-usage__name small {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.storage-compare {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-bottom: 12px;
}

.storage-compare__item {
  display: flex;
  flex-direction: column;
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.storage-compare__item--real {
  background: rgba(243, 128, 32, 0.12);
}

.storage-compare__label {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.storage-compare__value {
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.storage-compare__sign {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  opacity: var(--pm-alpha-50);
}

.storage-part {
  margin-bottom: 10px;
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.unassigned {
  margin: 0;
  padding: 0;
  list-style: none;
}

.unassigned__row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.unassigned__name,
.unassigned__size {
  display: flex;
  flex-direction: column;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.unassigned__size {
  flex-shrink: 0;
  text-align: right;
}

.unassigned__row small {
  font-size: var(--pm-text-xs);
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.users-usage__explain {
  margin: 0 0 14px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  font-size: var(--pm-text-sm);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.admin-card__icon--warning {
  color: rgb(var(--v-theme-warning));
  background: rgba(var(--v-theme-warning), var(--pm-alpha-12));
}

.privacy-risk {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: var(--pm-text-sm);
  line-height: 1.55;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.privacy-risk__block {
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.privacy-risk__block--risk {
  background: rgba(var(--v-theme-warning), var(--pm-alpha-12));
}

.privacy-risk__title {
  margin: 0 0 4px;
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
}

.privacy-risk p {
  margin: 0 0 4px;
}

.privacy-risk ul,
.privacy-risk ol {
  margin: 0;
  padding-left: 20px;
}

.privacy-risk li + li {
  margin-top: 2px;
}

.privacy-risk code {
  font-size: var(--pm-text-xs);
  word-break: break-all;
}

.resources-footnote {
  margin: 20px 0 0;
  font-size: var(--pm-text-xs);
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.ping-status--ok {
  background: rgba(59, 214, 113, 0.12);
}
.ping-status--ok .fact__icon {
  color: #22a05a;
}
.ping-status--unknown .fact__icon {
  opacity: var(--pm-alpha-60);
}
</style>
