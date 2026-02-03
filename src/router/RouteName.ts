import routeNameAllPictures from '@/views/allPicturesPage/router/routeName'
import routeNameVoyages from '@/views/voyagesPage/router/routeName'

const RouteName = {
  ROOT: 'root',
  HOME: 'home',
  MENTIONS_LEGALES: 'mentions_legales',
  PERSONAL_DATA: 'personal_data',
  CGU: 'cgu',
  ...routeNameAllPictures,
  ...routeNameVoyages
}

export default RouteName
