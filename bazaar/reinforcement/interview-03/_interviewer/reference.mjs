const compare=(a,b)=>a.price-b.price||(a.id<b.id?-1:a.id>b.id?1:0);
export function pageCatalog(records,cursor,limit) {
  if(!Number.isSafeInteger(limit)||limit<1)throw new RangeError('Invalid limit');
  const eligible=records.filter(r=>cursor===null||compare(r,cursor)>0).sort(compare);
  const items=eligible.slice(0,limit),last=items.at(-1);
  return {items,nextCursor:eligible.length>limit?{id:last.id,price:last.price}:null};
}
