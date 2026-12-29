import { jwtDecode } from "jwt-decode";
import { storageKeys } from "../../contexts/AuthContext";
import { ResultAndResponse, User, PossiblePermissions, Permition } from "../../shared-types";
import { getDomain } from "../../shared-types/utils/routes";
import { headerBearer, handleErrorResultAndResponse, portal } from "./conn/api";

export const cachedUser = new (class CachedUser {
  protected _val: User | undefined;
  get(){ return this._val }
  set(user: User | undefined){ this._val = user; }
})()

export interface ResponseMeAuth extends ResultAndResponse{
  data?: User
}
export async function me(token: string) : Promise<ResponseMeAuth>{
  const user = cachedUser.get();

  if(user){
    console.log('[cached-user]');
    return {
      result: true,
      response: 'Dados do usuário carregado',
      data: user
    }
  }

  console.log('[request-refresh-user]');
  try{
    let { data } = await portal.get<User>('/auth/me', headerBearer(token));
    
    let permitions = handleFormatPermitionsSlug(data.permitions) as PossiblePermissions[];
    data.permitions_slug = permitions;
    data.token = token;

    const jwt = decodeToken(token);
    
    //@ts-ignore
    if(data?.user_category?.slug !== jwt?.userCategory?.slug){
      const res = await changeCurrentClient(data.current_client, token);

      if(res.result && res.data) data = res.data! as any;
      else return {
        result: false,
        response: 'Não foi possível atualizar o token do usuário'
      }
    }else{
      handleRedirectToDedicatedServer(data, token);
      cachedUser.set(data);
    }

    return {
      result: true,
      response: 'Dados do usuário carregado',
      data
    };
  }
  catch(e: any){
    return handleErrorResultAndResponse(e, {
      result: false,
      response: 'Houve um erro ao carregar informações do usuário'
    });
  }
}
export function handleRedirectToDedicatedServer(data: User, token: string){
  if(!data.current_client || !data.clients) return;
    
  const client = data.clients.find((client) => client.id === data.current_client)
  if(!client) return;

  const redirect = (url: string, token: string) => {
    let hash = window.location.hash;
    if(!hash) hash = `#/?token=${token}`;
    else if(hash.includes('?')){
      if((hash.length - 1) === hash.indexOf('?')) hash += `token=${token}`;
      else hash += `&token=${token}`;
    }
    else hash += `?token=${token}`;

    window.location.href = `${url}${hash}`; // window.location.href = `${url}#/?token=${token}`
  }
  if(client.dedicated_server){
    const isHub = getDomain('hub') === '';
    /**
     * Para funcionar como esperado a url registrada deve ser a URL do HUB dedicado, e a url \
     * deve ser igual do isac, adicionando hub. no começo, exemplo:
     * 
     * https://hub.url_dedicada.com.br (hub) -- salva no client.dedicated_server
     * https://url_dedicada.com.br (isac)
     */
    let url = isHub ? client.dedicated_server : client.dedicated_server.replace('://hub.','://');
    if(window.location.origin !== url){
      if(
        !sessionStorage.getItem('isac@ignore-redirect-dedicated-server') &&
        !localStorage.getItem('isac@ignore-redirect-dedicated-server')
      ) redirect(url, token);
    }
  }
  else{
    const original_url = (() : string | undefined => {
      //@ts-ignore
      try{ return import.meta.env.VITE_RELATIVE_URL; }catch(e){}
      //@ts-ignore
      try{ return process.env.REACT_APP_RELATIVE_URL; }catch(e){}
      return undefined;
    })()
    
    if(original_url && typeof original_url === 'string') redirect(original_url, token);
  }
}
export function handleRedirectToDedicatedServerByFlowId(flow_id: string) : Boolean {
  const flowIdsOnDedicatedServer = {
    'https://arion.ivrim.com.br': [
      '67d8994f3cf6a9f96c8641af',
      '6808c74e6adbfe33faac098f',
      '685938a4d5883257c4f803be',
      '68764d08884d5153173b03ae',
      '68e54969a50fd9c84f9dd5e9',
      '690df7baaf484e01b2e93825',
      '6931eacbcd4c1174504402cf',
      '693724c91f67d6dffd041669',
      '6960fa11cf30eb668e1e371c',
      '697222a0a1978fe2d7aba517',
      '69722c3aa1978fe2d7aba57e'
    ],
    'https://muffato.ivrim.com.br': [
      '69b3f0c67a9f597f7cddfaa3',
      '69b3f10c7a9f597f7cddfabc',
      '6903683d8bcc1ba093933479',
      '6903692a8bcc1ba09393348a',
      '68ee9aba0a225845f9f1d355',
    ]
  }

  if(!flow_id) return false;

  const url = Object.entries(flowIdsOnDedicatedServer).find(
    ([_, flowIds]) => flowIds.includes(flow_id)
  )?.[0] as string | undefined;

  if(url && window.location.origin !== url){
    if(
      !sessionStorage.getItem('isac@ignore-redirect-dedicated-server') &&
      !localStorage.getItem('isac@ignore-redirect-dedicated-server')
    ){
      window.location.href = `${url}/${window.location.hash}`;
      return true;
    }
  }

  return false;
}
export async function logout() : Promise<ResultAndResponse>{
  sessionStorage.removeItem(storageKeys.token);
  localStorage.removeItem(storageKeys.token);

  cachedUser.set(undefined)

  return new Promise((resolve) => {
    resolve({
      result: true,
      response: 'Logout efetuado com sucesso'
    });
  });
}
export interface ChangeCurrentClientResponseType extends ResultAndResponse{
  data?: {
    token: string,
    permitions: Permition[],
    permitions_slug: PossiblePermissions[]
  }
}
export async function changeCurrentClient(client_id: string, token: string) : Promise<ChangeCurrentClientResponseType>{
  try{
    const { data } = await portal.get(`/auth/token/${client_id}`, headerBearer(token));

    let permitions_slug = handleFormatPermitionsSlug(data.permitions);

    const user = { ...data, permitions_slug }

    handleRedirectToDedicatedServer(data, data.token)
    
    cachedUser.set(user);

    return {
      result: true,
      response: 'Empresa alterada com sucesso',
      data: user
    };
  }catch(e){
    console.error(e);
    return {
      result: false,
      response: 'Houve um erro ao alterar a empresa'
    };
  }
}

function handleFormatPermitionsSlug(permitions: undefined | any | any[]) : string[]{
  if(permitions &&
    Array.isArray(permitions) && 
    permitions.length > 0 && 
    typeof permitions[0] === 'string'
  ) return permitions;

  return [];
}
interface JwtPayload {
  clientId: string,
  userCategory: {
    slug: string,
    permitionSlugs: string[],
    client_id: string,
    name: string,
    depth?: number
  },
  exp: number,
  iat: number,
  sub: string
}
function decodeToken(token: string): JwtPayload | null {
  try {
    return jwtDecode<JwtPayload>(token);
  } catch {
    return null;
  }
}