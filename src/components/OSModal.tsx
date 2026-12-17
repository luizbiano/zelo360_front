import {useEffect,useRef} from "react";
import type {ReactNode} from "react";
import "./OSModal.css";
export default function OSModal({title,subtitle,busy,onClose,children}:{title:string;subtitle:string;busy:boolean;onClose:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;if(!d)return;d.showModal();return()=>{d.close()}},[]);
 return <dialog ref={ref} className="os-modal" aria-labelledby="os-modal-title" onCancel={e=>{e.preventDefault();if(!busy)onClose()}}><header className="os-modal-header"><div><small>ZELO360 · ORDEM DE SERVIÇO</small><h2 id="os-modal-title">{title}</h2><p>{subtitle}</p></div><button type="button" aria-label="Fechar janela" disabled={busy} onClick={onClose}>×</button></header><div className="os-modal-body">{children}</div></dialog>
}
