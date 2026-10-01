export function createGenerationCache() {
  const generations=new Map(),values=new Map();const generation=k=>generations.get(k)??0;
  return {capture:key=>({key,generation:generation(key)}),invalidate(key){generations.set(key,generation(key)+1);values.delete(key);},fill(token,value){if(generation(token.key)!==token.generation)return false;values.set(token.key,value);return true;},get:key=>values.get(key)};
}
