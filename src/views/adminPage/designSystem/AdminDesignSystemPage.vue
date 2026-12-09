<template>
  <!-- Admin › Charte graphique : inventaire, calculé au build à partir du code (plugin
       design-inventory, vite.config.ts), des polices, tailles de texte, couleurs, boutons, arrondis,
       ombres, tailles d'icônes et points de rupture utilisés, avec les fichiers où ils apparaissent,
       et une échelle cible pour chaque famille afin d'uniformiser l'app. -->
  <AdminLayout title="Charte graphique" subtitle="Tous les styles utilisés dans l'app, où ils le sont, et vers quoi les ramener." :icon="mdiPaletteOutline">
    <div class="ds-toolbar">
      <label class="ds-search">
        <v-icon :icon="mdiFileSearchOutline" size="18" />
        <input v-model="fileQuery" type="search" placeholder="Filtrer par fichier (ex. explorePage, AlbumStyledCard)…" />
      </label>
      <span class="ds-meta">
        Inventaire de {{ inventory.fileCount }} fichiers · {{ generatedAt }}
        <template v-if="fileQuery.trim()"> · filtré sur « {{ fileQuery.trim() }} »</template>
      </span>
    </div>

    <nav class="ds-anchors" aria-label="Sections de la charte">
      <a v-for="section in SECTIONS" :key="section.id" :href="`#ds-${section.id}`" class="ds-anchors__item" @click.prevent="scrollToSection(section.id)">
        <v-icon :icon="section.icon" size="16" />
        {{ section.label }}
      </a>
    </nav>

    <!-- ─── Synthèse ─── -->
    <section id="ds-synthese" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Synthèse</h2>
        <p class="ds-section__subtitle">Nombre de valeurs différentes aujourd'hui, et cible proposée.</p>
      </header>
      <div class="ds-stats">
        <div v-for="stat in stats" :key="stat.label" class="ds-stat" :class="{ 'ds-stat--ok': stat.current <= stat.target }">
          <v-icon :icon="stat.icon" size="20" class="ds-stat__icon" />
          <span class="ds-stat__value">{{ stat.current }}</span>
          <span class="ds-stat__label">{{ stat.label }}</span>
          <span class="ds-stat__target">cible : {{ stat.target }}</span>
          <span v-if="stat.extra" class="ds-stat__extra">{{ stat.extra }}</span>
        </div>
      </div>

      <h3 class="ds-subtitle">Pistes d'uniformisation</h3>
      <ol class="ds-tips">
        <li v-for="tip in tips" :key="tip.title">
          <strong>{{ tip.title }}</strong>
          <span>{{ tip.text }}</span>
        </li>
      </ol>
    </section>

    <!-- ─── Couleurs ─── -->
    <section id="ds-couleurs" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Couleurs</h2>
        <p class="ds-section__subtitle">
          Palette du thème (plugins/vuetify.ts) avec son usage, puis les couleurs écrites en dur dans le code : celles proches d'une couleur du
          thème peuvent la remplacer (et suivraient alors le mode sombre).
        </p>
      </header>

      <h3 class="ds-subtitle">Palette fixe ({{ PALETTE_COLOR_COUNT }} couleurs)</h3>
      <p class="ds-note">
        assets/styles/palette.ts : mêmes valeurs en clair et en sombre. CSS : <code>rgb(var(--v-theme-pmInk))</code> ; props :
        <code>color="pmInk"</code> ; code : <code>PALETTE.pmInk</code>.
      </p>
      <div v-for="family in PALETTE_FAMILIES" :key="family.label" class="ds-scale ds-scale--palette">
        <span class="ds-scale__name">{{ family.label }}</span>
        <div class="ds-palette-row">
          <span
            v-for="name in family.colors"
            :key="name"
            class="ds-palette-chip"
            :class="{ 'ds-scale__step--unused': !themeUsage(name) }"
            :style="{ background: PALETTE[name], color: readableOn(PALETTE[name]) }"
            :title="`${name} · ${PALETTE[name]} · ${themeUsage(name)} utilisation(s)`"
          >
            <span>{{ name.replace(/^pm/, '') }}</span>
            <strong>{{ themeUsage(name) || '—' }}</strong>
          </span>
        </div>
      </div>

      <h3 class="ds-subtitle">Couleurs du thème (changent avec le mode sombre)</h3>
      <div class="ds-swatches">
        <div v-for="name in BASE_COLORS" :key="name" class="ds-swatch" :class="{ 'ds-swatch--unused': !themeUsage(name) }">
          <span class="ds-swatch__color" :style="{ background: palette[name], color: readableOn(palette[name] ?? '#ffffff') }">
            {{ themeUsage(name) ? `× ${themeUsage(name)}` : 'inutilisée' }}
          </span>
          <span class="ds-swatch__name">{{ name }}</span>
          <code class="ds-swatch__hex">{{ palette[name] }}</code>
        </div>
      </div>

      <h3 class="ds-subtitle">Nuanciers</h3>
      <div class="ds-scales">
        <div v-for="family in SCALE_FAMILIES" :key="family" class="ds-scale">
          <span class="ds-scale__name">{{ family }}</span>
          <div class="ds-scale__steps">
            <span
              v-for="step in SCALE_STEPS"
              :key="step"
              class="ds-scale__step"
              :class="{ 'ds-scale__step--unused': !themeUsage(`${family}${step}`) }"
              :style="{ background: palette[`${family}${step}`], color: readableOn(palette[`${family}${step}`] ?? '#ffffff') }"
              :title="`${family}${step} · ${palette[`${family}${step}`]} · ${themeUsage(`${family}${step}`)} utilisation(s)`"
            >
              <span>{{ step }}</span>
              <strong v-if="themeUsage(`${family}${step}`)">{{ themeUsage(`${family}${step}`) }}</strong>
            </span>
          </div>
        </div>
      </div>

      <h3 class="ds-subtitle">Usage des couleurs du thème ({{ filtered.themeColors.length }})</h3>
      <div class="ds-rows">
        <DesignUsageRow v-for="usage in shown(filtered.themeColors, 'themeColors', 10)" :key="usage.value" :usage="usage" :max="maxOf(filtered.themeColors)">
          <template #preview>
            <span class="ds-color-chip" :style="{ background: palette[usage.value] ?? `rgb(var(--v-theme-${usage.value}))` }" />
          </template>
        </DesignUsageRow>
      </div>
      <ShowMore :list="filtered.themeColors" section="themeColors" :limit="10" />

      <h3 class="ds-subtitle">Couleurs écrites en dur ({{ filtered.colors.length }})</h3>
      <p class="ds-note">
        Presque toutes dans les palettes de données (catégories des finances, types d'adresses, tranches d'albums, couleurs proposées,
        logos et couleurs de marques, drapeau), qui ont chacune leur propre fichier. Les autres sont à passer sur la palette.
      </p>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in shown(filtered.colors, 'colors', 15)"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.colors)"
          :tag="colorTag(usage).text"
          :tag-tone="colorTag(usage).tone"
        >
          <template #preview>
            <span class="ds-color-chip ds-color-chip--wide" :style="{ background: usage.value }" />
          </template>
        </DesignUsageRow>
      </div>
      <ShowMore :list="filtered.colors" section="colors" :limit="15" />
    </section>

    <!-- ─── Polices ─── -->
    <section id="ds-polices" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Polices</h2>
        <p class="ds-section__subtitle">Familles déclarées en CSS (font-family) ; Montserrat est aussi la police de tout le texte par défaut.</p>
      </header>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in filtered.fonts"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.fonts)"
          :details="FONT_ROLES[usage.value]?.role ?? ''"
          :tag="FONT_ROLES[usage.value] ? (FONT_ROLES[usage.value]!.keep ? 'à garder' : 'à remplacer') : undefined"
          :tag-tone="FONT_ROLES[usage.value]?.keep ? 'ok' : 'warn'"
        >
          <template #preview>
            <span class="ds-font-sample" :style="{ fontFamily: FONT_ROLES[usage.value]?.css ?? usage.value }">Carnet 2026</span>
          </template>
        </DesignUsageRow>
      </div>
    </section>

    <!-- ─── Textes ─── -->
    <section id="ds-textes" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Tailles de texte</h2>
        <p class="ds-section__subtitle">
          L'échelle de l'app (variables --pm-text-…, assets/styles/scss/tokens.scss) et où chaque taille est utilisée, les styles Vuetify /
          BaseTypography, puis ce qui reste hors échelle.
        </p>
      </header>

      <h3 class="ds-subtitle">Échelle de l'app ({{ TEXT_SCALE.length }} tailles · {{ totalCount(scaleUsages) }} usages)</h3>
      <p class="ds-note">
        Dans le CSS : <code>font-size: var(--pm-text-md)</code> ; dans les templates : <code>class="pm-text-md"</code> (ou BaseTypography). Chaque
        taille compte les deux ; cliquer dessus pour voir les fichiers qui l'utilisent.
      </p>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in scaleUsages"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(scaleUsages)"
          :label="`${TEXT_SCALE_TOKENS[usage.px!]} · ${usage.px} px · ${round(usage.px! / 16)} rem`"
          :details="scaleDetails(usage)"
          :tag="handWritten(usage) ? `${handWritten(usage)} écrits à la main` : 'tout en variable'"
          :tag-tone="handWritten(usage) ? 'warn' : 'ok'"
        >
          <template #preview>
            <span class="ds-type-sample" :style="{ fontSize: `${usage.px}px` }">Le voyage</span>
          </template>
        </DesignUsageRow>
      </div>

      <h3 class="ds-subtitle">Classes de texte ({{ filtered.typographyClasses.length }})</h3>
      <p class="ds-note">
        Dans les templates : <code>class="pm-text-md"</code> (taille + interligne de l'échelle), aussi produites par BaseTypography. Les classes
        de texte de Vuetify (text-body-2, text-caption…) ne sont plus utilisées.
      </p>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in filtered.typographyClasses"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.typographyClasses)"
          :tag="TEXT_CLASS_PX[usage.value] ? `${TEXT_CLASS_PX[usage.value]} px` : 'ancienne classe Vuetify'"
          :tag-tone="TEXT_CLASS_PX[usage.value] ? 'ok' : 'warn'"
        >
          <template #preview>
            <span :class="usage.value" class="ds-type-sample">Le voyage</span>
          </template>
        </DesignUsageRow>
      </div>

      <h3 class="ds-subtitle">Hors échelle ({{ outOfScale.length }} tailles · {{ totalCount(outOfScale) }} usages)</h3>
      <p class="ds-note">
        Moins de 10,5 px (couvertures, livre photo, pastilles minuscules) et plus de 40 px (grands titres des pages vitrines) : laissés exprès. Les
        autres sont à passer en variable (la pastille indique laquelle).
      </p>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in shown(outOfScale, 'outOfScale', 20)"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(outOfScale)"
          :tag="outOfScaleTag(usage.px!).text"
          :tag-tone="outOfScaleTag(usage.px!).tone"
        >
          <template #preview>
            <span class="ds-type-sample" :style="{ fontSize: `${Math.min(usage.px!, 48)}px` }">Le voyage</span>
          </template>
        </DesignUsageRow>
      </div>
      <ShowMore :list="outOfScale" section="outOfScale" :limit="20" />

      <h3 class="ds-subtitle">Tailles relatives ({{ relativeSizes.length }})</h3>
      <p class="ds-note">cqw : proportionnelles à la carte (couvertures d'album, livre photo) ; clamp / em / var : selon le contexte.</p>
      <div class="ds-rows">
        <DesignUsageRow v-for="usage in shown(relativeSizes, 'relativeSizes', 10)" :key="usage.value" :usage="usage" :max="maxOf(relativeSizes)" />
      </div>
      <ShowMore :list="relativeSizes" section="relativeSizes" :limit="10" />

      <h3 class="ds-subtitle">Graisses ({{ filtered.fontWeights.length }})</h3>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in filtered.fontWeights"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.fontWeights)"
          :tag="WEIGHT_SCALE.includes(usage.value) ? 'dans l’échelle' : 'à éviter'"
          :tag-tone="WEIGHT_SCALE.includes(usage.value) ? 'ok' : 'warn'"
        >
          <template #preview>
            <span class="ds-type-sample" :style="{ fontWeight: usage.value }">Le voyage {{ usage.value }}</span>
          </template>
        </DesignUsageRow>
      </div>
    </section>

    <!-- ─── Boutons ─── -->
    <section id="ds-boutons" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Boutons</h2>
        <p class="ds-section__subtitle">
          Les 3 composants de la charte, l'usage de chaque bouton dans l'appli (variantes rendues en vrai, boutons Vuetify restants compris),
          puis les zones cliquables faites main (lignes, tuiles, cartes).
        </p>
      </header>

      <h3 class="ds-subtitle">Les boutons de la charte (components/ui-kit/form)</h3>
      <div class="ds-proposal">
        <div class="ds-proposal__item">
          <span class="ds-proposal__icons">
            <PmBtn text="Enregistrer" :icon="mdiCheck" />
            <PmBtn text="Modifier" variant="outline" :icon="mdiPencilOutline" />
            <PmBtn text="Annuler" variant="text" />
            <PmBtn text="Supprimer" tone="danger" />
          </span>
          <span
            ><strong>PmBtn</strong> · actions, rectangle arrondi 8 px : plein (action principale), contour, texte, danger (tone) ; size sm 32 /
            md 40 / lg 48 px, icon, loading, block, to / href.</span
          >
        </div>
        <div class="ds-proposal__item">
          <span class="ds-proposal__icons">
            <PmChip text="Tout" active />
            <PmChip text="Albums" />
            <PmChip text="Lyon" :icon="mdiMapMarkerOutline" />
            <PmChip text="#plage" size="sm" />
          </span>
          <span><strong>PmChip</strong> · choix en pilule : filtres, tris, onglets, bascules de vue, tags ; active, icon, size sm / md.</span>
        </div>
        <div class="ds-proposal__item">
          <span class="ds-proposal__icons">
            <PmIconBtn :icon="mdiDotsVertical" label="Icône seule" />
            <PmIconBtn :icon="mdiPencilOutline" label="Icône seule verte" tone="primary" />
            <PmIconBtn :icon="mdiCrosshairsGps" label="Blanc" variant="frost" />
            <PmIconBtn :icon="mdiPlus" label="Plein" variant="solid" />
            <span class="ds-proposal__dark">
              <PmIconBtn :icon="mdiClose" label="Clair sur fond sombre" tone="light" />
            </span>
          </span>
          <span
            ><strong>PmIconBtn</strong> · boutons ronds : icône seule (tone primary, light, danger), blanc (frost, sur photo ou flottant), plein
            vert ; size sm 30 / md 36 / lg 44 / xl 52 px, loading.</span
          >
        </div>
      </div>

      <h3 class="ds-subtitle">Composants ({{ filtered.buttons.length }})</h3>
      <div v-for="usage in filtered.buttons" :key="usage.value" class="ds-button-group">
        <div class="ds-button-group__gallery">
          <div v-for="(count, variant) in usage.details" :key="variant" class="ds-button-group__demo">
            <component
              :is="({ PmIconBtn, PmBtn, PmChip } as Record<string, unknown>)[usage.value] ?? usage.value"
              v-bind="buttonDemoProps(usage.value, String(variant))"
            />
            <span>{{ variant }} × {{ count }}</span>
          </div>
        </div>
        <DesignUsageRow :usage="usage" :max="maxOf(filtered.buttons)" details="Cliquer pour voir les fichiers" />
      </div>

      <h3 class="ds-subtitle">
        Zones cliquables ({{ filtered.customButtons.length }} classes · {{ totalCount(filtered.customButtons) }} éléments)
      </h3>
      <div class="ds-note ds-zones-note">
        <p>
          <strong>Ce ne sont pas des boutons.</strong> Ce sont des éléments entiers sur lesquels on clique : une ligne de réglage ou de liste,
          une tuile photo, une carte d'album ou d'adresse, une case du calendrier, une option dans une fenêtre, un résultat de recherche,
          un auteur dans le fil… Ils sont écrits avec la balise <code>&lt;button&gt;</code> pour être utilisables au clavier et par les
          lecteurs d'écran, ce qui les fait apparaître ici.
        </p>
        <p>
          <strong>Pourquoi autant ?</strong> Chacun a sa propre mise en page (photo, titre, sous-titre, pastilles, flèche…) qui dépend de
          l'écran où il se trouve : il y a donc presque autant de classes que d'endroits de l'appli où l'on clique sur autre chose qu'un
          bouton. Ce n'est pas un doublon à supprimer : on ne les ramène pas à PmBtn / PmChip / PmIconBtn, qui sont faits pour des
          boutons.
        </p>
        <p>
          À surveiller : un vrai bouton (texte court, icône seule, pastille) qui apparaîtrait dans cette liste est à passer sur un
          composant de la charte. Piste possible ensuite : un même survol et un même contour de focus pour toutes ces zones.
        </p>
      </div>
      <div class="ds-rows">
        <DesignUsageRow v-for="usage in shown(filtered.customButtons, 'customButtons', 20)" :key="usage.value" :usage="usage" :max="maxOf(filtered.customButtons)" />
      </div>
      <ShowMore :list="filtered.customButtons" section="customButtons" :limit="20" />
    </section>

    <!-- ─── Arrondis ─── -->
    <section id="ds-arrondis" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Arrondis</h2>
        <p class="ds-section__subtitle">
          Échelle : {{ RADIUS_SCALE.map((px) => `${px} px`).join(', ') }} (variables --pm-radius-xs à --pm-radius-xl), pilule
          (--pm-radius-pill) et cercle (50 %). Les arrondis de Vuetify (classes rounded-*, composants) pointent aussi sur ces
          variables. Restent écrits à la main, exprès : les détails de moins de 3 px et les arrondis proportionnels (cqw).
        </p>
      </header>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in shown(filtered.radii, 'radii', 15)"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.radii)"
          :tag="usage.px !== undefined && usage.px < 999 ? scaleTag(usage.px, RADIUS_SCALE, 'px').text : undefined"
          :tag-tone="usage.px !== undefined ? scaleTag(usage.px, RADIUS_SCALE, 'px').tone : 'info'"
        >
          <template #preview>
            <span class="ds-radius-sample" :style="{ borderRadius: radiusPreview(usage) }" />
          </template>
        </DesignUsageRow>
      </div>
      <ShowMore :list="filtered.radii" section="radii" :limit="15" />
    </section>

    <!-- ─── Ombres ─── -->
    <section id="ds-ombres" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Ombres</h2>
        <p class="ds-section__subtitle">
          Les {{ SHADOW_SCALE.length }} ombres de l'échelle (variables de tokens.scss, aussi utilisées pour les élévations de Vuetify),
          puis toutes les valeurs du code : en variable (seule, ou contour + ombre), effets qui ne sont pas des ombres (spot qui
          assombrit l'écran, tranches pleines du livre), ou à convertir.
        </p>
      </header>
      <div class="ds-shadow-scale">
        <div v-for="shadow in SHADOW_SCALE" :key="shadow.name" class="ds-shadow-scale__item">
          <span class="ds-shadow-box ds-shadow-box--large" :style="{ boxShadow: `var(${shadow.token})` }" />
          <strong>{{ shadow.name }}</strong>
          <code>var({{ shadow.token }})</code>
          <span>{{ shadowCount(shadow.token) }} usages</span>
          <span>{{ shadow.use }}</span>
        </div>
      </div>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in shown(filtered.shadows, 'shadows', 12)"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.shadows)"
          :tag="shadowTag(usage.value).text"
          :tag-tone="shadowTag(usage.value).tone"
        >
          <template #preview>
            <span class="ds-shadow-box" :style="{ boxShadow: usage.value }" />
          </template>
        </DesignUsageRow>
      </div>
      <ShowMore :list="filtered.shadows" section="shadows" :limit="12" />
    </section>

    <!-- ─── Opacités ─── -->
    <section id="ds-opacites" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Opacités</h2>
        <p class="ds-section__subtitle">
          Échelle de {{ OPACITY_STEPS.length }} pas (--pm-alpha-4 à --pm-alpha-90, tokens.scss) pour les couleurs translucides
          (<code>rgba(var(--v-theme-pmBlack), var(--pm-alpha-50))</code>), les <code>opacity</code> et les opacités de Vuetify (texte
          secondaire, désactivé, survol…). 0 et 1 (invisible / plein des animations) ne sont pas comptés.
        </p>
      </header>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in opacitiesSorted"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.opacities)"
          :label="OPACITY_STEPS.includes(usage.px!) ? `${usage.value} · var(--pm-alpha-${usage.px})` : usage.value"
          :tag="OPACITY_STEPS.includes(usage.px!) ? 'échelle' : `→ ${opacityStep(usage.px! / 100)} %`"
          :tag-tone="OPACITY_STEPS.includes(usage.px!) ? 'ok' : 'warn'"
        >
          <template #preview>
            <span class="ds-opacity-sample">
              <span :style="{ background: `rgba(var(--v-theme-pmBlack), ${usage.px! / 100})` }" />
              <span :style="{ background: `rgba(var(--v-theme-primary), ${usage.px! / 100})` }" />
            </span>
          </template>
        </DesignUsageRow>
      </div>
    </section>

    <!-- ─── Icônes ─── -->
    <section id="ds-icones" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Tailles d'icônes</h2>
        <p class="ds-section__subtitle">Attribut size des &lt;v-icon&gt;. Échelle proposée : {{ ICON_SCALE.join(', ') }} px.</p>
      </header>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in shown(filtered.iconSizes, 'iconSizes', 15)"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.iconSizes)"
          :tag="iconTag(usage.value)?.text"
          :tag-tone="iconTag(usage.value)?.tone"
        >
          <template #preview>
            <v-icon :icon="mdiCompassOutline" :size="iconPx(usage.value) ?? 24" color="primaryText" />
          </template>
        </DesignUsageRow>
      </div>
      <ShowMore :list="filtered.iconSizes" section="iconSizes" :limit="15" />
    </section>

    <!-- ─── Points de rupture ─── -->
    <section id="ds-ecrans" class="ds-section">
      <header class="ds-section__head">
        <h2 class="ds-section__title">Points de rupture</h2>
        <p class="ds-section__subtitle">
          Une seule source (BREAKPOINTS, assets/styles/designTokens.ts) pour useDisplay() et les @media : {{ BREAKPOINT_SCALE.join(' / ') }} px — mobile en dessous de 560, PC à partir de 1024, grand écran à partir de 1280 (en CSS : max-width 559 / min-width 560, 1023 / 1024, 1279 / 1280). Les petits téléphones (520 px et moins) gardent leurs ajustements. Un test refuse tout autre @media.
        </p>
      </header>
      <div class="ds-rows">
        <DesignUsageRow
          v-for="usage in filtered.breakpoints"
          :key="usage.value"
          :usage="usage"
          :max="maxOf(filtered.breakpoints)"
          :tag="breakpointTag(usage).text"
          :tag-tone="breakpointTag(usage).tone"
        />
      </div>
    </section>
    <ScrollToTopButton />
  </AdminLayout>
</template>

<script setup lang="ts">
import '@fontsource/caveat/500.css'
import '@fontsource-variable/fraunces'
import {
  mdiCheck,
  mdiCircleOpacity,
  mdiClose,
  mdiCompassOutline,
  mdiCrosshairsGps,
  mdiPlus,
  mdiCursorDefaultClickOutline,
  mdiDotsVertical,
  mdiFileSearchOutline,
  mdiFormatFont,
  mdiFormatSize,
  mdiImageFilterHdr,
  mdiMapMarkerOutline,
  mdiMonitorCellphone,
  mdiPaletteOutline,
  mdiPencilOutline,
  mdiRoundedCorner,
  mdiShape,
  mdiViewDashboardOutline
} from '@mdi/js'
import inventory from 'virtual:design-inventory'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { useTheme } from 'vuetify'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import AdminLayout from '../components/AdminLayout.vue'
import { OPACITY_STEPS, mapRadiusValue, mapShadowValue, opacityStep } from '@/assets/styles/designTokens'
import { DATA_PALETTE_FILES, PALETTE, PALETTE_FAMILIES, nearestPaletteColor, type IPaletteColor } from '@/assets/styles/palette'
import type { IDesignUsage } from './designInventory.types'
import DesignUsageRow from './DesignUsageRow.vue'
import {
  BREAKPOINT_SCALE,
  FONT_ROLES,
  ICON_SCALE,
  RADIUS_SCALE,
  SHADOW_SCALE,
  TEXT_SCALE,
  TEXT_SCALE_ROLES,
  TEXT_SCALE_TOKENS,
  TEXT_CLASS_PX,
  WEIGHT_SCALE,
  filterInventory,
  nearestStep,
  readableOn,
  totalCount
} from './designGuide'

const SECTIONS = [
  { id: 'synthese', label: 'Synthèse', icon: mdiViewDashboardOutline },
  { id: 'couleurs', label: 'Couleurs', icon: mdiPaletteOutline },
  { id: 'polices', label: 'Polices', icon: mdiFormatFont },
  { id: 'textes', label: 'Tailles de texte', icon: mdiFormatSize },
  { id: 'boutons', label: 'Boutons', icon: mdiCursorDefaultClickOutline },
  { id: 'arrondis', label: 'Arrondis', icon: mdiRoundedCorner },
  { id: 'ombres', label: 'Ombres', icon: mdiImageFilterHdr },
  { id: 'opacites', label: 'Opacités', icon: mdiCircleOpacity },
  { id: 'icones', label: 'Icônes', icon: mdiShape },
  { id: 'ecrans', label: 'Écrans', icon: mdiMonitorCellphone }
]

const BASE_COLORS = ['primary', 'surface', 'on-surface', 'background', 'error', 'success', 'warning', 'info', 'white', 'mainBg', 'lightBorder', 'darkBorder']
const SCALE_FAMILIES = ['green', 'red', 'orange', 'yellow', 'blue', 'grey', 'black']
const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]

const theme = useTheme()
// Couleurs du thème clair (référence de la charte).
const palette = computed<Record<string, string>>(() => {
  const colors = theme.computedThemes.value.lightTheme?.colors ?? {}
  return Object.fromEntries(Object.entries(colors).map(([name, value]) => [name, String(value).toLowerCase()]))
})

const fileQuery = ref('')
const filtered = computed(() => filterInventory(inventory, fileQuery.value))

const generatedAt = new Date(inventory.generatedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

const round = (value: number) => Math.round(value * 1000) / 1000
const maxOf = (list: IDesignUsage[]) => list.reduce((max, usage) => Math.max(max, usage.count), 0)

const themeUsage = (name: string) => filtered.value.themeColors.find((usage) => usage.value === name)?.count ?? 0

// ─── « Voir tout » ───
const expanded = reactive<Record<string, boolean>>({})
const shown = <T,>(list: T[], section: string, limit: number) => (expanded[section] ? list : list.slice(0, limit))

const ShowMore = defineComponent({
  props: { list: { type: Array, required: true }, section: { type: String, required: true }, limit: { type: Number, required: true } },
  setup(props) {
    return () =>
      props.list.length > props.limit
        ? h(
            'button',
            { type: 'button', class: 'ds-more', onClick: () => (expanded[props.section] = !expanded[props.section]) },
            expanded[props.section] ? 'Réduire' : `Voir les ${props.list.length}`
          )
        : null
  }
})

// ─── Tailles ───
const pxSizes = computed(() => filtered.value.fontSizes.filter((usage) => usage.px !== undefined).sort((a, b) => a.px! - b.px!))
const relativeSizes = computed(() => filtered.value.fontSizes.filter((usage) => usage.px === undefined))
// Usages à une taille qui n'est pas dans l'échelle.
// Les 9 tailles de l'échelle, avec leurs usages (vides si aucun), et le reste.
// Chaque taille compte ses usages dans le CSS (font-size) ET ses classes pm-text-* dans les
// templates (directes ou via BaseTypography) : total réel, fichiers fusionnés.
const scaleUsages = computed<IDesignUsage[]>(() =>
  TEXT_SCALE.map((px) => {
    const css = pxSizes.value.find((usage) => usage.px === px)
    const token = TEXT_SCALE_TOKENS[px]!.replace(/^--/, '')
    const classes = filtered.value.typographyClasses.find((usage) => usage.value === token)
    const files = new Map<string, number>()
    for (const file of [...(css?.files ?? []), ...(classes?.files ?? [])]) files.set(file.file, (files.get(file.file) ?? 0) + file.count)
    return {
      value: `${px}px`,
      px,
      count: (css?.count ?? 0) + (classes?.count ?? 0),
      files: [...files.entries()].map(([file, count]) => ({ file, count })).sort((a, b) => b.count - a.count),
      details: { ...(css?.details ?? {}), ...(classes ? { [`classe ${token}`]: classes.count } : {}) }
    }
  })
)
const outOfScale = computed(() => pxSizes.value.filter((usage) => !TEXT_SCALE.includes(usage.px!)))
const outOfScaleCount = computed(() => totalCount(outOfScale.value))
// Tailles hors échelle à corriger (entre 10,5 et 40 px ; en dehors : voulu).
const MIN_SCALED_PX = 10.5
const MAX_SCALED_PX = 40
const outOfScaleToFix = computed(() => outOfScale.value.filter((usage) => usage.px! >= MIN_SCALED_PX && usage.px! <= MAX_SCALED_PX))

// Usages d'une taille de l'échelle écrits en px/rem plutôt qu'avec la variable ou la classe.
const isScaleSpelling = (spelling: string) => spelling.startsWith('var(') || spelling.startsWith('classe ')
const handWritten = (usage: IDesignUsage) =>
  Object.entries(usage.details ?? {}).reduce((sum, [spelling, count]) => (isScaleSpelling(spelling) ? sum : sum + count), 0)
const scaleDetails = (usage: IDesignUsage) => {
  const details = usage.details ?? {}
  const viaClass = Object.entries(details).reduce((sum, [spelling, count]) => (spelling.startsWith('classe ') ? sum + count : sum), 0)
  const viaVariable = Object.entries(details).reduce((sum, [spelling, count]) => (spelling.startsWith('var(') ? sum + count : sum), 0)
  return `${TEXT_SCALE_ROLES[usage.px!]} · CSS ${viaVariable} · templates ${viaClass}${handWritten(usage) ? ` · ${handWritten(usage)} en px/rem` : ''}`
}
const outOfScaleTag = (px: number): { text: string; tone: 'warn' | 'info' } => {
  if (px < MIN_SCALED_PX) return { text: 'très petit, voulu', tone: 'info' }
  if (px > MAX_SCALED_PX) return { text: 'grand titre, voulu', tone: 'info' }
  return { text: `→ var(${TEXT_SCALE_TOKENS[nearestStep(px, TEXT_SCALE)]})`, tone: 'warn' }
}

const scaleTag = (px: number, scale: number[], unit: string): { text: string; tone: 'ok' | 'warn' } => {
  const step = nearestStep(px, scale)
  return step === px ? { text: 'dans l’échelle', tone: 'ok' } : { text: `→ ${step} ${unit}`, tone: 'warn' }
}

const iconPx = (value: string): number | undefined => {
  const match = value.match(/^(\d+)px$/)
  if (match) return Number(match[1])
  return { 'par défaut (24px)': 24, small: 16, large: 36 }[value]
}

// Classes Vuetify rounded-* : leur valeur.
const ROUNDED_CLASSES: Record<string, string> = {
  'classe rounded-0': '0',
  'classe rounded-sm': '2px',
  'classe rounded-lg': '8px',
  'classe rounded-xl': '24px',
  'classe rounded-pill': '999px',
  'classe rounded-circle': '50%',
  'classe rounded-shaped': '24px 0'
}
// Ombre : de l'échelle, effet laissé exprès, ou valeur à convertir (règles de designTokens.ts).
const shadowTag = (value: string): { text: string; tone: 'ok' | 'warn' | 'info' } => {
  if (/^(var\(--pm-[\w-]+\)(, )?)+( ?!important)?$/.test(value.trim())) return { text: 'échelle', tone: 'ok' }
  if (value.trim().startsWith('none')) return { text: 'aucune', tone: 'info' }
  return mapShadowValue(value) ? { text: `→ ${mapShadowValue(value)}`, tone: 'warn' } : { text: 'effet', tone: 'info' }
}
const shadowsToFix = computed(() => filtered.value.shadows.filter((usage) => shadowTag(usage.value).tone === 'warn'))
// Arrondis encore écrits à la main qui ont une variable (classes Vuetify et variables : déjà dans l'échelle).
const radiiToFix = computed(() =>
  filtered.value.radii.filter(
    (usage) => !usage.value.startsWith('classe') && Object.keys(usage.details ?? {}).some((spelling) => mapRadiusValue(spelling))
  )
)

// Opacités de la plus faible à la plus forte.
const opacitiesSorted = computed(() => [...filtered.value.opacities].sort((a, b) => a.px! - b.px!))

// Usages d'une ombre de l'échelle (seule ou derrière un contour simulé).
const shadowCount = (token: string) =>
  totalCount(filtered.value.shadows.filter((usage) => usage.value.includes(`var(${token})`)))

const radiusPreview = (usage: IDesignUsage) => ROUNDED_CLASSES[usage.value] ?? (usage.px === 999 ? '999px' : usage.value)

// ─── Couleurs ───
const PALETTE_COLOR_COUNT = Object.keys(PALETTE).length
// Couleur écrite en dur : dans une palette de données (voulu), ou à passer sur la palette.
const isDataPaletteColor = (usage: IDesignUsage) => usage.files.every((file) => DATA_PALETTE_FILES.includes(file.file))
const colorTag = (usage: IDesignUsage): { text: string; tone: 'ok' | 'warn' | 'info' } => {
  if (isDataPaletteColor(usage)) return { text: 'palette de données', tone: 'info' }
  return { text: `→ ${nearestPaletteColor(usage.value).name}`, tone: 'warn' }
}
const colorsToFix = computed(() => filtered.value.colors.filter((usage) => !isDataPaletteColor(usage)))
const paletteInUse = computed(() => (Object.keys(PALETTE) as IPaletteColor[]).filter((name) => themeUsage(name) > 0).length)
const baseInUse = computed(() => BASE_COLORS.filter((name) => themeUsage(name) > 0).length)

// ─── Boutons : rendu d'une variante ───
const buttonDemoProps = (tag: string, detail: string) => {
  const variant = detail.split(' · ')[0]!
  if (tag === 'PmIconBtn') return { icon: mdiPencilOutline, label: variant, variant: variant.startsWith('variante') ? 'plain' : variant }
  if (tag === 'PmBtn')
    return { text: 'Bouton', variant: variant.startsWith('variante') ? 'fill' : variant, tone: detail.includes('danger') ? 'danger' : 'default' }
  if (tag === 'PmChip') return { text: 'Pastille', active: true }
  const isIcon = detail.includes('rond (icon)')
  const props: Record<string, unknown> = {}
  if (!variant.startsWith('variante')) props.variant = variant
  if (isIcon) {
    props.icon = mdiPencilOutline
    props.size = 'small'
  } else if (tag === 'BaseBtnIcon') {
    props.icon = mdiPencilOutline
  } else {
    props.text = tag === 'BaseBtnLink' ? 'Lien' : 'Bouton'
  }
  if (tag === 'v-btn' && !isIcon) props.color = 'primary'
  return props
}

// Styles de boutons : variantes des composants de la charte, et boutons Vuetify qui restent.
const buttonStylesInUse = computed(() => {
  const pm = filtered.value.buttons.filter((usage) => usage.value.startsWith('Pm'))
  const others = filtered.value.buttons.filter((usage) => !usage.value.startsWith('Pm'))
  return {
    pm: pm.reduce((sum, usage) => sum + Object.keys(usage.details ?? {}).filter((d) => !d.startsWith('variante dynamique')).length, 0),
    other: others.reduce((sum, usage) => sum + Object.keys(usage.details ?? {}).length, 0),
    otherCount: totalCount(others)
  }
})

// Tailles d'icônes : de l'échelle (taille par défaut 24 px comprise), à corriger, et illustrations (> 48 px).
const iconSizesInScale = computed(() => {
  const sizes = new Set<number>()
  let toFix = 0
  let illustrations = 0
  for (const usage of filtered.value.iconSizes) {
    const px = iconPx(usage.value)
    if (px === undefined) continue
    if (px > 48) illustrations++
    else if (ICON_SCALE.includes(px)) sizes.add(px)
    else toFix++
  }
  return { inUse: sizes.size, toFix, illustrations }
})

// Pastille d'une taille d'icône : dans l'échelle, illustration voulue (> 48 px), ou taille à viser.
const iconTag = (value: string): { text: string; tone: 'ok' | 'warn' | 'info' } | undefined => {
  const px = iconPx(value)
  if (px === undefined) return undefined
  if (px > 48) return { text: 'illustration, voulu', tone: 'info' }
  return scaleTag(px, ICON_SCALE, 'px')
}

// Point de rupture : seuil de la charte (max-width N-1 ou min-width N), petit téléphone, ou hors échelle.
const breakpointStep = (usage: IDesignUsage): number | undefined => {
  const px = usage.px
  if (px === undefined) return undefined
  if (usage.value.startsWith('useDisplay')) return BREAKPOINT_SCALE.includes(px) ? px : undefined
  const step = usage.value.startsWith('max') ? px + 1 : px
  return BREAKPOINT_SCALE.includes(step) ? step : undefined
}
const breakpointTag = (usage: IDesignUsage): { text: string; tone: 'ok' | 'warn' | 'info' } => {
  if (breakpointStep(usage)) return { text: 'dans l’échelle', tone: 'ok' }
  if ((usage.px ?? 0) <= 520) return { text: 'petit téléphone, voulu', tone: 'info' }
  return { text: 'hors échelle', tone: 'warn' }
}
const breakpointsInUse = computed(() => {
  const steps = new Set<number>()
  let toFix = 0
  let smallPhones = 0
  for (const usage of filtered.value.breakpoints) {
    const step = breakpointStep(usage)
    if (step) steps.add(step)
    else if ((usage.px ?? 0) <= 520) smallPhones++
    else toFix++
  }
  return { steps: steps.size, toFix, smallPhones }
})

// ─── Synthèse ───
// Nombre de valeurs utilisées dans l'app : celles de l'échelle effectivement employées, plus celles
// encore à convertir ; les exceptions voulues (effets, extrêmes) sont indiquées à part.
const textSizesInUse = computed(() => scaleUsages.value.filter((usage) => usage.count > 0).length + outOfScaleToFix.value.length)
const textSizesExceptions = computed(() => outOfScale.value.length - outOfScaleToFix.value.length)

const shadowTokensInUse = computed(
  () => SHADOW_SCALE.filter((shadow) => filtered.value.shadows.some((usage) => usage.value.includes(`var(${shadow.token})`))).length
)
const shadowEffects = computed(() => filtered.value.shadows.filter((usage) => shadowTag(usage.value).text === 'effet').length)

// Arrondis de l'échelle employés : 4 / 8 / 12 / 16 / 24 px, pilule, cercle (valeurs, variables ou classes).
const RADIUS_IN_SCALE = ['--pm-radius-xs', '--pm-radius-sm', '--pm-radius-md', '--pm-radius-lg', '--pm-radius-xl', '--pm-radius-pill']
const radiusTokensInUse = computed(() => {
  const values = filtered.value.radii.flatMap((usage) => [usage.value, ...Object.keys(usage.details ?? {})])
  const tokens = RADIUS_IN_SCALE.filter((token) => values.some((value) => value.includes(`var(${token})`)))
  return tokens.length + (values.some((value) => value === '50%') ? 1 : 0)
})
const radiusExceptions = computed(
  () => filtered.value.radii.filter((usage) => usage.px === undefined && !usage.value.includes('var(') && !usage.value.startsWith('classe') && usage.value !== '50%').length +
    filtered.value.radii.filter((usage) => usage.px !== undefined && usage.px < 3).length
)

const stats = computed(() => {
  const value = filtered.value
  return [
    { label: 'polices', icon: mdiFormatFont, current: value.fonts.length, target: 4 },
    {
      label: 'tailles de texte',
      icon: mdiFormatSize,
      current: textSizesInUse.value,
      target: TEXT_SCALE.length,
      extra: textSizesExceptions.value ? `+ ${textSizesExceptions.value} hors échelle voulues (très petites, très grands titres)` : ''
    },
    { label: 'graisses', icon: mdiFormatFont, current: value.fontWeights.length, target: WEIGHT_SCALE.length },
    {
      label: 'couleurs',
      icon: mdiPaletteOutline,
      current: paletteInUse.value + baseInUse.value + colorsToFix.value.length,
      target: PALETTE_COLOR_COUNT + BASE_COLORS.length,
      extra: `palette fixe ${paletteInUse.value} + thème ${baseInUse.value}${colorsToFix.value.length ? ` + ${colorsToFix.value.length} en dur` : ''} · + ${value.colors.length - colorsToFix.value.length} dans les palettes de données`
    },
    {
      label: 'styles de boutons',
      icon: mdiCursorDefaultClickOutline,
      current: buttonStylesInUse.value.pm + buttonStylesInUse.value.other,
      target: 8,
      extra: `charte ${buttonStylesInUse.value.pm} · Vuetify restants ${buttonStylesInUse.value.other} (${buttonStylesInUse.value.otherCount} boutons) · + ${value.customButtons.length} zones cliquables faites main`
    },
    {
      label: 'arrondis',
      icon: mdiRoundedCorner,
      current: radiusTokensInUse.value + radiiToFix.value.length,
      target: RADIUS_IN_SCALE.length + 1,
      extra: radiusExceptions.value ? `+ ${radiusExceptions.value} voulus (moins de 3 px, proportionnels)` : ''
    },
    {
      label: 'ombres',
      icon: mdiImageFilterHdr,
      current: shadowTokensInUse.value + shadowsToFix.value.length,
      target: SHADOW_SCALE.length,
      extra: shadowEffects.value ? `+ ${shadowEffects.value} effets voulus (spot, tranches du livre)` : ''
    },
    {
      label: 'opacités',
      icon: mdiCircleOpacity,
      current: value.opacities.length,
      target: OPACITY_STEPS.length
    },
    {
      label: "tailles d'icônes",
      icon: mdiShape,
      current: iconSizesInScale.value.inUse + iconSizesInScale.value.toFix,
      target: ICON_SCALE.length,
      extra: iconSizesInScale.value.illustrations ? `+ ${iconSizesInScale.value.illustrations} grandes illustrations voulues (plus de 48 px)` : ''
    },
    {
      label: 'points de rupture',
      icon: mdiMonitorCellphone,
      current: breakpointsInUse.value.steps + breakpointsInUse.value.toFix,
      target: BREAKPOINT_SCALE.length,
      extra: breakpointsInUse.value.smallPhones ? `+ ${breakpointsInUse.value.smallPhones} ajustements petits téléphones (≤ 520 px)` : ''
    }
  ]
})

const tips = computed(() => {
  const value = filtered.value
  const mobile600 = value.breakpoints.find((usage) => usage.value === 'max-width 600px')?.count ?? 0
  const mobileDisplay = value.breakpoints.find((usage) => usage.value.startsWith('useDisplay'))?.count ?? 0
  return [
    {
      title: `Tailles de texte : échelle de ${TEXT_SCALE.length} tailles en place, ${outOfScaleCount.value} usages hors échelle (dont ${totalCount(outOfScaleToFix.value)} à corriger)`,
      text: 'Fait : une seule source, les 9 variables de l’échelle (assets/styles/scss/tokens.scss), dans le CSS (font-size: var(--pm-text-…)) comme dans les templates (classes pm-text-…, aussi produites par BaseTypography), à la place des classes de texte de Vuetify. Restent hors échelle, exprès, les très petites tailles (couvertures, livre photo), les très grands titres et les titres fluides (clamp) des pages vitrines. Tout nouveau style : font-size: var(--pm-text-…), jamais une valeur écrite à la main.'
    },
    {
      title: `Boutons : ${totalCount(value.customButtons)} <button> faits main (${value.customButtons.length} styles)`,
      text: 'Créer les 4 boutons de base et la pastille proposés (section Boutons) puis remplacer les styles maison au fil des retouches ; les pastilles de filtre (feed, tri, notes…) sont les premières candidates.'
    },
    {
      title: `Couleurs : palette fixe de ${PALETTE_COLOR_COUNT} couleurs + couleurs du thème, ${colorsToFix.value.length} écrites en dur hors palettes de données`,
      text: 'Fait : une seule source, assets/styles/palette.ts (ajoutée aux deux thèmes Vuetify), pour le CSS, les props et le code. Restent en dur, chacune dans son propre fichier, les palettes de données. Prochaine étape possible : ramener les opacités des voiles noirs et blancs sur photos (une quarantaine de valeurs) à quelques niveaux.'
    },
    {
      title: 'Polices : 4 familles suffisent',
      text: 'Montserrat (app), Fraunces (titres), Caveat (manuscrit), Bebas Neue (affiches). Georgia et la police système sont à remplacer ; Bebas Neue est déclarée mais jamais chargée (@fontsource/bebas-neue n’est importé nulle part, repli sur Impact).'
    },
    {
      title: `Points de rupture : ${mobile600} règles à 600 px contre ${mobileDisplay} useDisplay() à 560 px`,
      text: 'Entre 560 et 600 px de large, le JS dit « PC » mais le CSS dit « mobile ». S’aligner sur 560 / 960 / 1280 px.'
    },
    {
      title: `Arrondis et ombres : ${radiiToFix.value.length + shadowsToFix.value.length} valeurs hors échelle à corriger`,
      text: `Fait : une seule source, les variables --pm-radius-… (4 / 8 / 12 / 16 / 24 px, pilule ; cercle = 50 %) et les ${SHADOW_SCALE.length} ombres --pm-shadow-… / --pm-ring-…, pour le code de l’appli comme pour Vuetify (étape de build). Restent écrits à la main, exprès : les détails de moins de 3 px, les arrondis proportionnels (cqw) et quelques effets qui ne sont pas des ombres.`
    }
  ]
})

// Défilement vers une section (la page défile dans #main).
const scrollToSection = (id: string) => document.getElementById(`ds-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
</script>

<style scoped>
.ds-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.ds-search {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 260px;
  padding: 9px 16px;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.1);
}

.ds-search:focus-within {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}

.ds-search input {
  flex: 1;
  border: none;
  outline: none;
  background: none;
  color: inherit;
  font-size: var(--pm-text-md);
}

.ds-meta {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), 0.6);
}

/* Raccourcis vers les sections, collés en haut en défilant. */
.ds-anchors {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  gap: 6px;
  margin: 0 -16px 16px;
  padding: 10px 16px;
  overflow-x: auto;
  background: rgb(var(--v-theme-background));
  scrollbar-width: none;
}

.ds-anchors__item {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.1);
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  text-decoration: none;
}

.ds-anchors__item:hover {
  background: rgb(var(--v-theme-primary));
  box-shadow: none;
  color: #fff;
}

.ds-section {
  margin-bottom: 20px;
  padding: 24px;
  border-radius: 22px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.06), 0 6px 18px rgba(0, 0, 0, 0.05);
  scroll-margin-top: 64px;
}

.ds-section__head {
  margin-bottom: 18px;
}

/* !important : typography.scss impose la taille des h2. */
.ds-section__title {
  margin: 0;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-3xl) !important;
  font-weight: 700;
  line-height: 1.2 !important;
}

.ds-section__subtitle {
  margin: 4px 0 0;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), 0.65);
}

.ds-subtitle {
  margin: 26px 0 10px;
  font-size: var(--pm-text-xs) !important;
  font-weight: 800;
  letter-spacing: 0.08em;
  line-height: 1.4 !important;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primaryText));
}

.ds-note {
  margin: -4px 0 8px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.ds-rows {
  display: flex;
  flex-direction: column;
}

.ds-more {
  margin-top: 8px;
  padding: 6px 14px;
  border: 1px solid rgba(var(--v-theme-primary), 0.4);
  border-radius: 999px;
  background: none;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.ds-more:hover {
  background: rgba(var(--v-theme-primary), 0.08);
}

/* ─── Synthèse ─── */
.ds-stats {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.ds-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 16px;
  border-radius: 18px;
  background: rgba(var(--v-theme-warning), 0.1);
}

.ds-stat--ok {
  background: rgba(var(--v-theme-success), 0.1);
}

.ds-stat__icon {
  margin-bottom: 4px;
  color: rgb(var(--v-theme-primaryText));
}

.ds-stat__value {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-3xl);
  font-weight: 700;
  line-height: 1;
}

.ds-stat__label {
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.ds-stat__extra {
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), 0.5);
}

.ds-stat__target {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.ds-tips {
  display: grid;
  gap: 10px;
  margin: 0;
  padding-left: 22px;
}

.ds-tips li {
  padding-left: 4px;
  font-size: var(--pm-text-md);
  line-height: 1.5;
}

.ds-tips strong {
  display: block;
}

.ds-tips span {
  color: rgba(var(--v-theme-on-surface), 0.75);
}

/* ─── Couleurs ─── */
.ds-swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
}

.ds-swatch {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ds-swatch__color {
  display: flex;
  align-items: flex-end;
  height: 64px;
  margin-bottom: 4px;
  padding: 8px 10px;
  border-radius: 14px;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.ds-swatch--unused .ds-swatch__color {
  opacity: 0.45;
}

.ds-swatch__name {
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.ds-swatch__hex,
.ds-shadow-scale__item code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), 0.6);
}

/* Palette fixe : une rangée de pastilles par famille. */
.ds-scale--palette {
  margin-bottom: 8px;
}

.ds-palette-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ds-palette-chip {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 92px;
  height: 56px;
  padding: 6px 8px;
  border-radius: var(--pm-radius-md);
  box-shadow: var(--pm-ring);
  font-size: var(--pm-text-2xs);
}

.ds-palette-chip strong {
  font-size: var(--pm-text-xs);
}

.ds-scales {
  display: grid;
  gap: 8px;
}

.ds-scale {
  display: grid;
  grid-template-columns: 70px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
}

.ds-scale__name {
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.ds-scale__steps {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 4px;
}

.ds-scale__step {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 48px;
  padding: 5px 6px;
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
  font-size: var(--pm-text-2xs);
}

.ds-scale__step strong {
  font-size: var(--pm-text-xs);
}

/* Teinte inutilisée : estompée. */
.ds-scale__step--unused {
  opacity: 0.3;
}

.ds-color-chip {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.1);
}

.ds-color-chip--wide {
  width: 120px;
}

/* ─── Polices et textes ─── */
.ds-font-sample {
  font-size: var(--pm-text-2xl);
  white-space: nowrap;
}

.ds-type-sample {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ─── Boutons ─── */
.ds-proposal {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.ds-proposal__item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 16px;
  border-radius: 18px;
  background: rgba(var(--v-theme-primary), 0.05);
  font-size: var(--pm-text-sm);
  line-height: 1.45;
}

.ds-zones-note {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.ds-zones-note p {
  margin: 0;
}

.ds-proposal__icons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

/* Fond sombre pour montrer les variantes posées sur une photo. */
.ds-proposal__dark {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmForest));
}

.ds-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.ds-button-group {
  margin-bottom: 10px;
  padding: 14px 14px 4px;
  border-radius: 18px;
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.08);
}

.ds-button-group__gallery {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  padding: 4px 6px 10px;
}

.ds-button-group__demo {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), 0.6);
}

/* ─── Arrondis et ombres ─── */
.ds-radius-sample {
  width: 64px;
  height: 36px;
  border: 2px solid rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.12);
}

/* Aperçu d'une opacité : noir et vert du thème, sur un damier. */
.ds-opacity-sample {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: var(--pm-radius-sm);
  background: repeating-conic-gradient(rgb(var(--v-theme-pmMist)) 0 25%, rgb(var(--v-theme-pmWhite)) 0 50%) 0 0 / 12px 12px;
}

.ds-opacity-sample span {
  width: 56px;
  height: 28px;
  border-radius: var(--pm-radius-xs);
}

.ds-shadow-scale {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

.ds-shadow-scale__item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 18px;
  border-radius: 18px;
  background: rgba(var(--v-theme-on-surface), 0.03);
  font-size: var(--pm-text-sm);
}

.ds-shadow-box {
  width: 80px;
  height: 36px;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
}

.ds-shadow-box--large {
  width: 100%;
  height: 70px;
  margin-bottom: 10px;
  border-radius: 14px;
}

@media (max-width: 700px) {
  .ds-section {
    padding: 18px 14px;
  }

  .ds-scale {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }

  .ds-scale__step {
    height: 40px;
    padding: 4px;
  }
}
</style>
