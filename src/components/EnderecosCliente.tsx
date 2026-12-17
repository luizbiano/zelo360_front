import {useEffect,useState} from "react";
import type {FormEvent} from "react";
import {api} from "../api/client";
type Address={id:number;nome:string;endereco:string};
export default function EnderecosCliente({cliente,token,canEdit,onClose}:{cliente:{id:number;nome:string};token:string;canEdit:boolean;onClose:()=>void}){
 const [rows,setRows]=useState<Address[]>([]),[edit,setEdit]=useState<Partial<Address>|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const path="/clientes/"+cliente.id+"/enderecos";
 useEffect(()=>{let active=true;api(path,"GET",undefined,token).then(r=>{if(active)setRows(r)}).catch(e=>{if(active)setError(String(e))});return()=>{active=false}},[path,token]);
 async function save(e:FormEvent){e.preventDefault();if(!edit||!canEdit)return;setBusy(true);setError("");try{await api(path+(edit.id?"/"+edit.id:""),edit.id?"PUT":"POST",{nome:edit.nome,endereco:edit.endereco},token);setRows(await api(path,"GET",undefined,token));setEdit(null)}catch(e){setError(String(e))}finally{setBusy(false)}}
 return <div className="tablewrap"><h2>Endereços — {cliente.nome}</h2><button onClick={onClose}>Fechar endereços</button>{canEdit&&<button onClick={()=>setEdit({nome:"",endereco:""})}>+ Novo endereço</button>}{error&&<p role="alert">{error}</p>}{edit&&<form onSubmit={save}><label>Identificação<input required maxLength={100} value={edit.nome||""} onChange={e=>setEdit({...edit,nome:e.target.value})}/></label><label>Endereço completo<input required maxLength={300} value={edit.endereco||""} onChange={e=>setEdit({...edit,endereco:e.target.value})}/></label><button disabled={busy}>Salvar endereço</button><button type="button" onClick={()=>setEdit(null)}>Cancelar</button></form>}<table><thead><tr><th>Identificação</th><th>Endereço</th>{canEdit&&<th>Ações</th>}</tr></thead><tbody>{rows.map(a=><tr key={a.id}><td>{a.nome}</td><td>{a.endereco}</td>{canEdit&&<td><button onClick={()=>setEdit(a)}>Editar</button></td>}</tr>)}</tbody></table>{!rows.length&&<p>Nenhum endereço de execução cadastrado.</p>}</div>
}
