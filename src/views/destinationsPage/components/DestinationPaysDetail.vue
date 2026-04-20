<template>
  <div>
    <div v-if="isAuthenticated" class="d-flex justify-end mb-2">
      <BaseBtnPrimary text="Modifier" @click="openModify" />
    </div>

    <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiHelp" size="36" />
    </v-divider>
    <BaseTypography
      :variant="ITypographyVariant.h2"
      text="Informations sur le pays"
      text-color="primary"
      class="font-weight-semiBold my-2 text-center"
    />

    <v-row class="mt-2 mb-5 mx-2">
      <!-- Statistiques -->
      <v-col cols="12" md="4">
        <BaseTypography
          :variant="ITypographyVariant.body1"
          text="STATISTIQUES"
          class="font-weight-bold text-black800 mb-2 text-center"
        />
        <BaseTable>
          <template #body>
            <tr v-if="pays.stats.capitale">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Capitale" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.capitale" /></td>
            </tr>
            <tr v-if="pays.stats.population">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Population" />
              </td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.population" /></td>
            </tr>
            <tr v-if="pays.stats.superficie">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Superficie" />
              </td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.superficie" /></td>
            </tr>
            <tr v-if="pays.stats.langue">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Langue" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.langue" /></td>
            </tr>
            <tr v-if="pays.stats.systemePolitique">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Système politique" />
              </td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.systemePolitique" /></td>
            </tr>
            <tr v-if="pays.stats.indiceDemocratique">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Indice démocratique" />
              </td>
              <td>
                <div class="d-flex align-center ga-1">
                  <BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.indiceDemocratique" />
                  <BaseToolTip :label="DEMOCRACY_INDEX_TOOLTIP" pre-wrap color="white" />
                </div>
              </td>
            </tr>
            <tr v-if="pays.stats.salaireMedian">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Salaire médian" />
              </td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.salaireMedian" /></td>
            </tr>
            <tr v-if="pays.stats.smic">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="SMIC" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.smic" /></td>
            </tr>
            <tr v-if="pays.stats.securiteSociale">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Sécurité sociale" />
              </td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.securiteSociale" /></td>
            </tr>
            <tr v-if="pays.stats.retraite">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Retraite" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.retraite" /></td>
            </tr>
            <tr v-if="pays.stats.droitsHumains">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Droits humains" />
              </td>
              <td>
                <div class="d-flex align-center ga-1">
                  <BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.droitsHumains" />
                  <BaseToolTip :label="FREEDOM_TOOLTIP" pre-wrap color="white" />
                </div>
              </td>
            </tr>
            <tr v-if="pays.stats.droitsDeLaPresse">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Droits de la presse" />
              </td>
              <td>
                <div class="d-flex align-center ga-1">
                  <BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.droitsDeLaPresse" />
                  <BaseToolTip :label="PRESS_FREEDOM_TOOLTIP" pre-wrap color="white" />
                </div>
              </td>
            </tr>
            <tr v-if="pays.stats.droitsFemmes">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Droits des femmes" />
              </td>
              <td>
                <div class="d-flex align-center ga-1">
                  <BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.droitsFemmes" />
                  <BaseToolTip :label="GENDER_GAP_TOOLTIP" pre-wrap color="white" />
                </div>
              </td>
            </tr>
          </template>
        </BaseTable>
      </v-col>

      <!-- Textes -->
      <v-col cols="12" md="8">
        <div v-if="pays.histoire" class="mb-4" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="HISTOIRE"
            class="font-weight-bold text-black800 mb-1"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="pays.histoire" />
        </div>
        <div v-if="pays.culture" class="mb-4" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="CULTURE"
            class="font-weight-bold text-black800 mb-1"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="pays.culture" />
        </div>
        <div v-if="pays.interetsAVisiter" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="INTÉRÊTS À VISITER"
            class="font-weight-bold text-black800 mb-1"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="pays.interetsAVisiter" />
        </div>
      </v-col>
    </v-row>

    <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiMapMarker" size="36" />
    </v-divider>
    <BaseTypography
      :variant="ITypographyVariant.h2"
      text="Quelques villes/villages à visiter"
      text-color="primary"
      class="font-weight-semiBold my-2 text-center"
    />

    <!-- Cards des villes -->
    <DestinationPaysCards :lieux="lieux" @ville-selected="emit('villeSelected', $event)" class="my-5" />

    <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiCamera" size="36" />
    </v-divider>
    <BaseTypography
      :variant="ITypographyVariant.h2"
      text="Les coins sympas à visiter"
      text-color="primary"
      class="font-weight-semiBold my-2 text-center"
    />

    <v-row justify="center">
      <v-col cols="12" lg="6">
        <AdressesPaysMap :pays="pays" />
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import type { IPays } from '@/interfaces/IPays'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiHelp, mdiMapMarker, mdiCamera } from '@mdi/js'
import { computed } from 'vue'
import AdressesPaysMap from './AdressesPaysMap.vue'
import DestinationPaysCards from './DestinationPaysCards.vue'
import ModalModifyInfoPays from './ModalModifyInfoPays.vue'

const DEMOCRACY_INDEX_TOOLTIP = `Le Democracy Index, publié par l'Economist Intelligence Unit (groupe The Economist), repose sur 60 indicateurs en 5 catégories :

• Processus électoral et pluralisme : qualité des élections, pluralisme des partis, accès équitable au vote, indépendance des autorités électorales.
• Fonctionnement du gouvernement : efficacité, transparence, corruption, contrôle démocratique des dirigeants.
• Participation politique : taux de participation, implication des citoyens, adhésion aux partis, engagement politique.
• Culture politique démocratique : acceptation des valeurs démocratiques, soutien à la démocratie, tolérance envers les institutions.
• Libertés civiles : liberté d'expression, de presse, de religion, d'association, protection des droits individuels.

Score final = moyenne des 5 catégories (0 à 10).
8 – 10 → Démocratie complète
6 – 7,99 → Démocratie imparfaite
4 – 5,99 → Régime hybride
< 4 → Régime autoritaire`

const FREEDOM_TOOLTIP = `Freedom in the World, indice publié chaque année par Freedom House qui mesure le niveau de liberté politique et de libertés civiles dans les pays.

Le score (0–100) est basé sur 25 critères évaluant notamment :
• la liberté des élections
• le pluralisme politique
• la liberté d'expression
• la liberté de religion
• la liberté d'association
• l'état de droit

Les pays sont classés en trois catégories :
Libre, Partiellement libre ou Non libre.`

const PRESS_FREEDOM_TOOLTIP = `World Press Freedom Index, indice publié chaque année par Reporters sans frontières qui évalue le niveau de liberté et d'indépendance des médias dans les pays.

Le score (0–100) repose sur plusieurs critères :
• pluralisme des médias
• indépendance journalistique
• cadre légal
• sécurité des journalistes
• absence de pressions politiques ou économiques

Plus le score est élevé, plus la liberté de la presse est forte.`

const GENDER_GAP_TOOLTIP = `Global Gender Gap Index, indice publié chaque année par le World Economic Forum qui mesure l'écart entre les femmes et les hommes dans différents domaines de la société.

Le score (0 à 1) évalue les inégalités dans quatre domaines :
• participation économique (salaires, emploi, accès aux postes de direction)
• éducation (accès à l’école et aux études)
• santé (espérance de vie et santé)
• pouvoir politique (présence des femmes au gouvernement et au parlement)

Un score de 1 signifie une égalité totale entre les sexes.`

interface IProps {
  pays: IPays
  lieux: ILieu[]
}

const props = defineProps<IProps>()
const emit = defineEmits<{ villeSelected: [nom: string]; updated: [pays: IPays] }>()

const { open } = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const openModify = () => {
  open({
    component: ModalModifyInfoPays,
    componentProps: {
      pays: props.pays,
      onUpdated: (updated: IPays) => emit('updated', updated)
    }
  })
}
</script>
