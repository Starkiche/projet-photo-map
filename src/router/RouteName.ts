import routeNameAllPictures from '@/views/allPicturesPage/router/routeName'
import routeNameVoyagesList from '@/views/voyagesPage/router/routeName'
import routeNameVoyagePage from '@/views/voyagePage/router/routeName'
import routeNameAdressesPage from '@/views/adressesPage/router/routeName'

const RouteName = {
  ROOT: 'root',
  HOME: 'home',
  MENTIONS_LEGALES: 'mentions_legales',
  PERSONAL_DATA: 'personal_data',
  CGU: 'cgu',
  ...routeNameAllPictures,
  ...routeNameVoyagesList,
  ...routeNameVoyagePage,
  ...routeNameAdressesPage
}

export default RouteName
