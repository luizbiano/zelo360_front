import {useEffect, useState} from "react";
import type {FormEvent} from "react";
import {api} from "../api/client";
import "./Estoque.css";

type Warehouse = {id:number; codigo:string; nome:string; endereco?:string|null};
type Location = {id:number; almoxarifado_id:number; codigo:string; descricao:string};
type Product = {id:number; nome:string; unidade?:string|null};
type Config = {id:number; produto_id:number; almoxarifado_id:number; minimo:string; maximo:string|null};
type Position = {id:number; produto_estoque_id:number; almoxarifado_id:number; localizacao_id:number};
type PositionBalance = Position & {fisico:string; reservado:string; disponivel:string};
type Balance = Config & {fisico:string; reservado:string; disponivel:string; custo_medio:string; posicoes:PositionBalance[]};
type Options = {almoxarifados:Warehouse[]; localizacoes:Location[]; produtos:Product[]};
type Tab = "almoxarifados"|"localizacoes"|"parametros"|"saldos";
type Permissions = Record<string,string[]>;
type Draft = {id?:number; codigo:string; nome:string; endereco:string; descricao:string; almoxarifado_id:string; produto_id:string; minimo:string; maximo:string};

const tabs: {id:Tab; label:string; module:string}[] = [
    {id:"almoxarifados", label:"Almoxarifados", module:"almoxarifados"},
    {id:"localizacoes", label:"Localizações", module:"estoque_localizacoes"},
    {id:"parametros", label:"Produtos por almoxarifado", module:"estoque_parametros"},
    {id:"saldos", label:"Saldos", module:"estoque_saldos"},
];
export const stockModules = tabs.map(t=>t.module);
const emptyOptions:Options={almoxarifados:[],localizacoes:[],produtos:[]};
const blank = (warehouse=""):Draft => ({codigo:"",nome:"",endereco:"",descricao:"",almoxarifado_id:warehouse,produto_id:"",minimo:"0",maximo:""});
const qty = (value:string) => Number(value).toLocaleString("pt-BR",{minimumFractionDigits:3,maximumFractionDigits:3});
const cost = (value:string) => Number(value).toLocaleString("pt-BR",{style:"currency",currency:"BRL",minimumFractionDigits:2,maximumFractionDigits:6});

export default function Estoque({token,permissions}:{token:string;permissions:Permissions}){
    const visible=tabs.filter(t=>permissions[t.module]?.includes("consultar"));
    const [tab,setTab]=useState<Tab>(visible[0]?.id||"saldos");
    const [options,setOptions]=useState<Options>(emptyOptions);
    const [warehouses,setWarehouses]=useState<Warehouse[]>([]);
    const [locations,setLocations]=useState<Location[]>([]);
    const [configs,setConfigs]=useState<Config[]>([]);
    const [balances,setBalances]=useState<Balance[]>([]);
    const [warehouse,setWarehouse]=useState("");
    const [search,setSearch]=useState("");
    const [draft,setDraft]=useState<Draft|null>(null);
    const [selected,setSelected]=useState<Config|null>(null);
    const [positions,setPositions]=useState<Position[]>([]);
    const [positionId,setPositionId]=useState("");
    const [expanded,setExpanded]=useState<number|null>(null);
    const [busy,setBusy]=useState(false);
    const [loading,setLoading]=useState(true);
    const [positionsLoading,setPositionsLoading]=useState(false);
    const [version,refresh]=useState(0);
    const [error,setError]=useState("");
    const [notice,setNotice]=useState("");
    const module=tabs.find(t=>t.id===tab)!.module;
    const can=(operation:string)=>permissions[module]?.includes(operation)||false;
    const matches=(...values:(string|undefined|null)[])=>values.join(" ").toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR"));
    const warehouseName=(id:number)=>{const w=options.almoxarifados.find(x=>x.id===id);return w? w.codigo+" — "+w.nome:"Almoxarifado indisponível"};
    const product=(id:number)=>options.produtos.find(x=>x.id===id);
    const productName=(id:number)=>product(id)?.nome||"Produto indisponível";
    const locationName=(id:number)=>{const l=options.localizacoes.find(x=>x.id===id);return l?l.codigo+" — "+l.descricao:"Localização indisponível"};

    useEffect(()=>{
        let active=true;
        setLoading(true);
        const filter=warehouse&&tab!=="almoxarifados"?"?almoxarifado_id="+warehouse:"";
        Promise.all([api("/estoque/opcoes","GET",undefined,token), api("/estoque/"+tab+filter,"GET",undefined,token)])
            .then(([opts,rows])=>{
                if(!active)return;
                setOptions(opts);
                if(tab==="almoxarifados")setWarehouses(rows);
                else if(tab==="localizacoes")setLocations(rows);
                else if(tab==="parametros")setConfigs(rows);
                else setBalances(rows);
            }).catch(e=>{if(active)setError(String(e.message||e))})
            .finally(()=>{if(active)setLoading(false)});
        return ()=>{active=false};
    },[tab,warehouse,token,version]);
    useEffect(()=>{
        let active=true;
        setPositions([]);
        setPositionId("");
        setPositionsLoading(!!selected);
        if(selected)api("/estoque/parametros/"+selected.id+"/posicoes","GET",undefined,token)
            .then(rows=>{if(active)setPositions(rows)})
            .catch(e=>{if(active)setError(String(e.message||e))})
            .finally(()=>{if(active)setPositionsLoading(false)});
        return ()=>{active=false};
    },[selected,token,version]);

    function switchTab(next:Tab){
        setTab(next);setDraft(null);setSelected(null);setExpanded(null);setWarehouse("");setSearch("");setError("");setNotice("");setLoading(true);
    }
    function patch(values:Partial<Draft>){setDraft(prev=>prev?{...prev,...values}:prev)}
    async function save(e:FormEvent){
        e.preventDefault();
        if(!draft||busy)return;
        setError("");setNotice("");setBusy(true);
        let body:unknown;
        if(tab==="almoxarifados")body={codigo:draft.codigo,nome:draft.nome,endereco:draft.endereco||null};
        else if(tab==="localizacoes")body={codigo:draft.codigo,descricao:draft.descricao,...(!draft.id?{almoxarifado_id:Number(draft.almoxarifado_id)}:{})};
        else body={minimo:draft.minimo,maximo:draft.maximo===""?null:draft.maximo,...(!draft.id?{produto_id:Number(draft.produto_id),almoxarifado_id:Number(draft.almoxarifado_id)}:{})};
        try{
            await api("/estoque/"+tab+(draft.id?"/"+draft.id:""),draft.id?"PUT":"POST",body,token);
            setDraft(null);setNotice("Registro salvo.");refresh(v=>v+1);
        }catch(e){setError(e instanceof Error?e.message:String(e))}
        finally{setBusy(false)}
    }
    async function remove(path:string,id:number){
        if(busy||!confirm("Excluir este vínculo ou cadastro?"))return;
        setBusy(true);setError("");setNotice("");
        try{
            await api("/estoque/"+path+"/"+id,"DELETE",undefined,token);
            if(path==="parametros"&&selected?.id===id)setSelected(null);
            if(path===tab&&draft?.id===id)setDraft(null);
            setNotice("Registro excluído.");refresh(v=>v+1);
        }catch(e){setError(e instanceof Error?e.message:String(e))}
        finally{setBusy(false)}
    }
    async function link(e:FormEvent){
        e.preventDefault();
        if(!selected||!positionId||busy)return;
        setBusy(true);setError("");setNotice("");
        try{
            await api("/estoque/posicoes","POST",{produto_estoque_id:selected.id,localizacao_id:Number(positionId)},token);
            setNotice("Localização vinculada.");refresh(v=>v+1);
        }catch(e){setError(e instanceof Error?e.message:String(e))}
        finally{setBusy(false)}
    }
    const warehouseOptions=options.almoxarifados.map(w=><option key={w.id} value={w.id}>{w.codigo} — {w.nome}</option>);
    const actions=can("editar")||can("excluir");
    const edit=(values:Partial<Draft>)=>{setDraft({...blank(),...values});setSelected(null);setError("");setNotice("")};
    const actionButtons=(id:number,values:Partial<Draft>)=><>
        {can("editar")&&<button disabled={busy} onClick={()=>edit({id,...values})}>Editar</button>}
        {can("excluir")&&<button className="stock-secondary" disabled={busy} onClick={()=>void remove(tab,id)}>Excluir</button>}
    </>;
    const filteredWarehouses=warehouses.filter(w=>matches(w.codigo,w.nome,w.endereco));
    const filteredLocations=locations.filter(l=>matches(l.codigo,l.descricao,warehouseName(l.almoxarifado_id)));
    const filteredConfigs=configs.filter(r=>matches(productName(r.produto_id),warehouseName(r.almoxarifado_id)));
    const filteredBalances=balances.filter(r=>matches(productName(r.produto_id),warehouseName(r.almoxarifado_id)));
    const count=tab==="almoxarifados"?filteredWarehouses.length:tab==="localizacoes"?filteredLocations.length:tab==="parametros"?filteredConfigs.length:filteredBalances.length;

    return <div className="registry stock">
        <h1>Estoque e materiais</h1>
        <nav className="stock-tabs" aria-label="Seções de estoque">{visible.map(t=><button key={t.id} disabled={busy} className={tab===t.id?"stock-active":""} aria-pressed={tab===t.id} onClick={()=>switchTab(t.id)}>{t.label}</button>)}</nav>
        <div className="toolbar stock-toolbar">
            <input aria-label="Pesquisar" placeholder="Pesquisar por nome ou código" value={search} onChange={e=>setSearch(e.target.value)}/>
            {tab!=="almoxarifados"&&<select aria-label="Filtrar almoxarifado" disabled={busy} value={warehouse} onChange={e=>{setWarehouse(e.target.value);setDraft(null);setSelected(null);setExpanded(null);setLoading(true)}}><option value="">Todos os almoxarifados</option>{warehouseOptions}</select>}
            {tab!=="saldos"&&can("incluir")&&<button disabled={busy||loading} onClick={()=>edit({almoxarifado_id:warehouse})}>+ Novo</button>}
            <button className="stock-secondary" disabled={busy||loading} onClick={()=>{setError("");refresh(v=>v+1)}}>Atualizar</button>
        </div>
        {error&&<p className="stock-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
        {draft&&<form onSubmit={save} className="stock-editor">
            <h2>{draft.id?"Editar":"Novo"} {tab==="almoxarifados"?"almoxarifado":tab==="localizacoes"?"localização":"parâmetro de estoque"}</h2>
            <div className="stock-fields">
                {tab!=="almoxarifados"&&<label>Almoxarifado<select required disabled={!!draft.id||busy} value={draft.almoxarifado_id} onChange={e=>patch({almoxarifado_id:e.target.value})}><option value="">Selecione</option>{warehouseOptions}</select></label>}
                {tab==="parametros"&&<label>Produto<select required disabled={!!draft.id||busy} value={draft.produto_id} onChange={e=>patch({produto_id:e.target.value})}><option value="">Selecione</option>{options.produtos.map(p=><option key={p.id} value={p.id}>{p.nome}{p.unidade?" ("+p.unidade+")":""}</option>)}</select></label>}
                {tab!=="parametros"&&<label>Código<input required maxLength={tab==="almoxarifados"?30:40} value={draft.codigo} onChange={e=>patch({codigo:e.target.value.toUpperCase()})}/></label>}
                {tab==="almoxarifados"&&<><label>Nome<input required maxLength={120} value={draft.nome} onChange={e=>patch({nome:e.target.value})}/></label><label className="stock-wide">Endereço<input maxLength={300} value={draft.endereco} onChange={e=>patch({endereco:e.target.value})}/></label></>}
                {tab==="localizacoes"&&<label>Descrição<input required maxLength={120} value={draft.descricao} onChange={e=>patch({descricao:e.target.value})}/></label>}
                {tab==="parametros"&&<><label>Estoque mínimo<input required type="number" min="0" step=".001" value={draft.minimo} onChange={e=>patch({minimo:e.target.value})}/></label><label>Estoque máximo (opcional)<input type="number" min={draft.minimo||"0"} step=".001" placeholder="Sem limite" value={draft.maximo} onChange={e=>patch({maximo:e.target.value})}/></label></>}
            </div>
            <div className="stock-actions"><button disabled={busy}>Salvar</button><button type="button" className="stock-secondary" disabled={busy} onClick={()=>setDraft(null)}>Cancelar</button></div>
        </form>}
        {loading?<p role="status">Carregando…</p>:<div className="tablewrap">
            {tab==="almoxarifados"&&<table><thead><tr><th>Código</th><th>Nome</th><th>Endereço</th>{actions&&<th>Ações</th>}</tr></thead><tbody>{filteredWarehouses.map(w=><tr key={w.id}><td>{w.codigo}</td><td>{w.nome}</td><td>{w.endereco||"—"}</td>{actions&&<td className="stock-row-actions">{actionButtons(w.id,{codigo:w.codigo,nome:w.nome,endereco:w.endereco||""})}</td>}</tr>)}</tbody></table>}
            {tab==="localizacoes"&&<table><thead><tr><th>Almoxarifado</th><th>Código</th><th>Descrição</th>{actions&&<th>Ações</th>}</tr></thead><tbody>{filteredLocations.map(l=><tr key={l.id}><td>{warehouseName(l.almoxarifado_id)}</td><td>{l.codigo}</td><td>{l.descricao}</td>{actions&&<td className="stock-row-actions">{actionButtons(l.id,{almoxarifado_id:String(l.almoxarifado_id),codigo:l.codigo,descricao:l.descricao})}</td>}</tr>)}</tbody></table>}
            {tab==="parametros"&&<table><thead><tr><th>Produto</th><th>Almoxarifado</th><th>Mínimo</th><th>Máximo</th><th>Ações</th></tr></thead><tbody>{filteredConfigs.map(c=><tr key={c.id}><td>{productName(c.produto_id)} <small>{product(c.produto_id)?.unidade}</small></td><td>{warehouseName(c.almoxarifado_id)}</td><td>{qty(c.minimo)}</td><td>{c.maximo===null?"—":qty(c.maximo)}</td><td className="stock-row-actions"><button disabled={busy} onClick={()=>{setDraft(null);setSelected(c);setError("");setNotice("")}}>Localizações</button>{actionButtons(c.id,{produto_id:String(c.produto_id),almoxarifado_id:String(c.almoxarifado_id),minimo:c.minimo,maximo:c.maximo??""})}</td></tr>)}</tbody></table>}
            {tab==="saldos"&&<table><thead><tr><th>Produto</th><th>Almoxarifado</th><th>Físico</th><th>Reservado</th><th>Disponível</th><th>Custo médio</th><th>Localizações</th></tr></thead><tbody>{filteredBalances.map(b=><BalanceRows key={b.id} balance={b} productName={productName(b.produto_id)} unit={product(b.produto_id)?.unidade} warehouseName={warehouseName(b.almoxarifado_id)} locationName={locationName} expanded={expanded===b.id} toggle={()=>setExpanded(expanded===b.id?null:b.id)}/>)}</tbody></table>}
            {count===0&&<p>Nenhum registro encontrado.</p>}
            <small>{count} registro(s)</small>
        </div>}
        {selected&&tab==="parametros"&&<section className="stock-positions">
            <div className="stock-heading"><div><h2>Localizações do produto</h2><p>{productName(selected.produto_id)} · {warehouseName(selected.almoxarifado_id)}</p></div><button className="stock-secondary" disabled={busy} onClick={()=>setSelected(null)}>Fechar</button></div>
            {can("editar")&&<form className="stock-link" onSubmit={link}><label>Localização<select required disabled={busy||positionsLoading} value={positionId} onChange={e=>setPositionId(e.target.value)}><option value="">Selecione</option>{options.localizacoes.filter(l=>l.almoxarifado_id===selected.almoxarifado_id&&!positions.some(p=>p.localizacao_id===l.id)).map(l=><option value={l.id} key={l.id}>{l.codigo} — {l.descricao}</option>)}</select></label><button disabled={busy||!positionId||positionsLoading}>Vincular</button></form>}
            {positionsLoading?<p>Carregando…</p>:<table><thead><tr><th>Localização</th>{can("excluir")&&<th>Ações</th>}</tr></thead><tbody>{positions.map(p=><tr key={p.id}><td>{locationName(p.localizacao_id)}</td>{can("excluir")&&<td><button className="stock-secondary" disabled={busy} onClick={()=>void remove("posicoes",p.id)}>Desvincular</button></td>}</tr>)}</tbody></table>}
            {!positionsLoading&&!positions.length&&<p>Nenhuma localização vinculada.</p>}
        </section>}
    </div>
}

function BalanceRows({balance:b, productName, unit, warehouseName, locationName, expanded, toggle}:{balance:Balance;productName:string;unit?:string|null;warehouseName:string;locationName:(id:number)=>string;expanded:boolean;toggle:()=>void}){
    return <><tr><td>{productName} <small>{unit}</small></td><td>{warehouseName}</td><td>{qty(b.fisico)}</td><td>{qty(b.reservado)}</td><td><strong>{qty(b.disponivel)}</strong></td><td>{cost(b.custo_medio)}</td><td><button className="stock-secondary" aria-expanded={expanded} onClick={toggle}>{expanded?"Ocultar":"Detalhar"}</button></td></tr>
    {expanded&&<tr><td colSpan={7}><div className="stock-balance-detail"><table><thead><tr><th>Localização</th><th>Físico</th><th>Reservado</th><th>Disponível</th></tr></thead><tbody>{b.posicoes.map(p=><tr key={p.id}><td>{locationName(p.localizacao_id)}</td><td>{qty(p.fisico)}</td><td>{qty(p.reservado)}</td><td>{qty(p.disponivel)}</td></tr>)}</tbody></table>{!b.posicoes.length&&<p>Nenhuma localização vinculada.</p>}</div></td></tr>}</>
}
