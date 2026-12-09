<template>
  <!-- Conditions générales d'utilisation : acceptées obligatoirement à l'inscription (RegisterPage.vue,
       date d'acceptation gardée en base : users.cgu_accepted_at). Même mise en page que les mentions légales. -->
  <div class="legal-page">
    <div class="legal-hero pa-6 pa-md-10 text-center">
      <v-icon :icon="mdiFileDocumentCheckOutline" size="32" color="primaryText" class="mb-3" />
      <BaseTypography :variant="ITypographyVariant.h1" text="Conditions générales d'utilisation" class="font-weight-bold d-block" />
      <BaseTypography
        :variant="ITypographyVariant.caption"
        :text="`Dernière mise à jour : ${CGU_UPDATED_AT}`"
        class="text-medium-emphasis d-block mt-2"
      />
    </div>

    <v-row class="pa-6 pa-md-10 pt-0" justify="center">
      <v-col cols="12" md="9" lg="8">
        <v-card v-for="section in sections" :key="section.title" rounded="lg" flat border class="pa-6 pa-md-8 mb-5">
          <div class="d-flex align-center ga-3 mb-3">
            <v-icon :icon="section.icon" size="24" color="primaryText" />
            <BaseTypography :variant="ITypographyVariant.h3" :text="section.title" class="font-weight-bold" />
          </div>
          <BaseTypography
            v-for="(paragraph, i) in section.paragraphs"
            :key="i"
            :variant="ITypographyVariant.body2"
            :text="paragraph"
            class="text-medium-emphasis mb-2 legal-paragraph"
          />
        </v-card>

        <div class="text-center mt-6">
          <BaseTypography
            :variant="ITypographyVariant.caption"
            text="Une question sur ces conditions ?"
            class="text-medium-emphasis d-block mb-2"
          />
          <PmBtn size="sm" text="Nous contacter" :icon="mdiEmail" :to="{ name: RouteName.CONTACT }" />
        </div>
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { CGU_UPDATED_AT } from '@/constants/cgu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiAccountCancelOutline,
  mdiAccountCircleOutline,
  mdiAlertCircleOutline,
  mdiCrownOutline,
  mdiDatabaseOutline,
  mdiEmail,
  mdiFileDocumentCheckOutline,
  mdiGavel,
  mdiImageMultipleOutline,
  mdiPencilOutline,
  mdiTools
} from '@mdi/js'
import { onMounted } from 'vue'

onMounted(() => {
  useLoaderStore().hide()
})

const sections = [
  {
    title: '1. Objet et acceptation',
    icon: mdiFileDocumentCheckOutline,
    paragraphs: [
      "Photo Map est un projet personnel et non commercial édité par Martin Couderc (ci-après « l'éditeur »), qui permet de cartographier ses voyages, de publier des albums photo et de partager des adresses.",
      "Les présentes conditions générales d'utilisation (CGU) encadrent l'utilisation du site. Créer un compte implique de les avoir lues et acceptées sans réserve.",
      "L'accès au site est réservé à un cercle restreint : chaque demande d'inscription est examinée par l'éditeur, qui est libre de l'accepter ou de la refuser sans avoir à se justifier."
    ]
  },
  {
    title: '2. Un service en cours de développement',
    icon: mdiTools,
    paragraphs: [
      "Photo Map est en cours de développement et fourni « en l'état » : ses fonctionnalités peuvent évoluer, être modifiées ou retirées à tout moment, et des bugs peuvent survenir.",
      "L'éditeur ne garantit ni la disponibilité permanente du site, ni la conservation des données. Les photos publiées sont stockées dans une version réduite : conservez toujours vos fichiers d'origine de votre côté."
    ]
  },
  {
    title: '3. Votre compte',
    icon: mdiAccountCircleOutline,
    paragraphs: [
      "Vous vous engagez à fournir des informations exactes à l'inscription et à garder votre mot de passe confidentiel. Un compte est personnel.",
      'Vous êtes responsable de toute activité réalisée depuis votre compte.'
    ]
  },
  {
    title: '4. Vos contenus',
    icon: mdiImageMultipleOutline,
    paragraphs: [
      'Vous restez propriétaire des photos, textes et autres contenus que vous publiez, et vous en êtes seul responsable. Vous garantissez disposer des droits nécessaires, notamment l’accord des personnes reconnaissables sur vos photos.',
      "Sont interdits les contenus illicites, haineux, violents, pornographiques, diffamatoires ou portant atteinte à la vie privée ou aux droits d'autrui, ainsi que le harcèlement et le spam.",
      "En publiant un contenu, vous autorisez son affichage sur le site selon les réglages de visibilité que vous choisissez (public, abonnés, privé). Tout contenu peut être signalé à l'éditeur via la page Contact ; l'éditeur peut retirer un contenu à tout moment."
    ]
  },
  {
    title: "5. Suspension et suppression par l'éditeur",
    icon: mdiAccountCancelOutline,
    paragraphs: [
      "L'éditeur se réserve le droit, à tout moment et sans avoir à en donner la raison, de suspendre ou de supprimer un compte, ainsi que tout ou partie des données et contenus qui y sont associés (photos, albums, adresses, commentaires…).",
      "Cette suppression est définitive. L'éditeur peut, sans y être tenu, prévenir l'utilisateur au préalable.",
      "Pour un compte bénéficiant d'une offre payante, une suppression qui ne fait pas suite à un manquement aux présentes conditions donne lieu au remboursement de la période payée et non utilisée."
    ]
  },
  {
    title: '6. Suppression par vous',
    icon: mdiPencilOutline,
    paragraphs: [
      'Vous pouvez supprimer votre compte à tout moment depuis Paramètres › Supprimer mon compte. Vos données et contenus sont alors supprimés définitivement.'
    ]
  },
  {
    title: '7. Offre Premium',
    icon: mdiCrownOutline,
    paragraphs: [
      "Une offre Premium peut donner accès à davantage d'espace et de fonctionnalités. Ses conditions (prix, durée, limites) sont présentées au moment de la souscription.",
      "À la fin de l'offre, les limites de l'offre gratuite s'appliquent de nouveau : les contenus qui les dépassent peuvent être supprimés, après information de l'utilisateur."
    ]
  },
  {
    title: '8. Responsabilité',
    icon: mdiAlertCircleOutline,
    paragraphs: [
      "Dans les limites permises par la loi, l'éditeur ne saurait être tenu responsable d'une interruption du service, d'une perte de données ou de l'usage que font les utilisateurs du site et des contenus qu'ils y publient."
    ]
  },
  {
    title: '9. Données personnelles',
    icon: mdiDatabaseOutline,
    paragraphs: [
      'Les données collectées et vos droits sur celles-ci sont décrits dans les mentions légales. Vous pouvez demander leur modification ou leur suppression via la page Contact.'
    ]
  },
  {
    title: '10. Modification des CGU et droit applicable',
    icon: mdiGavel,
    paragraphs: [
      "L'éditeur peut modifier les présentes conditions à tout moment ; la version en vigueur est celle publiée sur cette page. Continuer à utiliser le site après une modification vaut acceptation des nouvelles conditions.",
      'Les présentes conditions sont soumises au droit français.'
    ]
  }
]
</script>

<style scoped>
.legal-page {
  max-width: 1100px;
  margin: 0 auto;
}

.legal-hero {
  padding-top: 4rem;
}

.legal-paragraph:last-child {
  margin-bottom: 0 !important;
}
</style>
