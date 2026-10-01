export function catalogKey({store,locale,currency,query=''}) {
  store=store.trim();locale=locale.toLowerCase();currency=currency.toUpperCase();query=query.trim().replace(/\s+/g,' ').toLowerCase();
  if(!store||!['en-us','fr-fr'].includes(locale)||!['USD','EUR'].includes(currency))throw new RangeError('Unsupported dimension');
  return JSON.stringify(['catalog-v1',store,locale,currency,query]);
}
