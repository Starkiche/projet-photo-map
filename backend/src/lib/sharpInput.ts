// Images envoyées par les utilisateurs : décodées malgré de petites anomalies sans gravité (fréquentes
// dans les JPEG de téléphones, ex. « Corrupt JPEG data: extraneous bytes »). Par défaut, sharp refuse
// l'image au moindre avertissement : ces photos étaient ignorées à l'envoi.
export const SHARP_INPUT = { failOn: 'none' } as const
