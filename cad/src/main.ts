import { fromMoldAI, type Seed } from './editor/moldai-import';
import { bootstrapApplication } from '@angular/platform-browser';
import { CadPageComponent } from './editor/cad-page.component';
import { normalizeDocument, type PatternDocument } from './editor/pattern-model';

interface Host {
 name: string;
 initialPrint?: boolean;
 initial: PatternDocument;
 selected(id:string|null):void;
 exported():void;
 dirty():void;
 save(doc:PatternDocument):Promise<boolean>;
}
declare global {
 interface Window {
   moldaiCad:Host;
   applyDraft(seed:Seed):void;
   currentDrawing():PatternDocument;
   receiveDrawing(doc:PatternDocument):void;
   mountCad(host:Omit<Host,'initial'> & {initial: PatternDocument | null; seed:Seed}):Promise<void>;
 }
}
window.mountCad = async host => {
 window.moldaiCad = {...host, initial:host.initial ? normalizeDocument(host.initial) : fromMoldAI(host.seed)};
 const app=await bootstrapApplication(CadPageComponent);
 window.addEventListener('pagehide',()=>app.destroy(),{once:true});
};
