(()=>{
const bc=new BroadcastChannel('fake-lk');
const RoomEvent={ActiveSpeakersChanged:'activeSpeakersChanged',DataReceived:'dataReceived',Disconnected:'disconnected',LocalTrackUnpublished:'localTrackUnpublished',ParticipantConnected:'participantConnected',ParticipantDisconnected:'participantDisconnected',ParticipantPermissionsChanged:'participantPermissionsChanged',Reconnected:'reconnected',Reconnecting:'reconnecting',TrackMuted:'trackMuted',TrackSubscribed:'trackSubscribed',TrackUnmuted:'trackUnmuted',TrackUnsubscribed:'trackUnsubscribed'};
class Room{constructor(){this.h={};this.remoteParticipants=new Map();this.state='disconnected';const me=this;
 this.localParticipant={identity:'',name:'',isLocal:true,permissions:{canPublish:true,canPublishData:true,canSubscribe:true},
  publishData:async(data,opt)=>{bc.postMessage({t:'data',from:me.id,data:Array.from(data),topic:opt?.topic,dest:opt?.destinationIdentities||null});},
  setMicrophoneEnabled:async()=>{},setScreenShareEnabled:async()=>{},getTrackPublication:()=>undefined};
 bc.onmessage=e=>{const m=e.data;if(!me.id||m.from===me.id)return;
  if(m.t==='join'||m.t==='here'){if(!me.remoteParticipants.has(m.from)){const p=me.mk(m);me.remoteParticipants.set(m.from,p);me.emit('participantConnected',p);} if(m.t==='join')bc.postMessage({t:'here',from:me.id,name:me.name,meta:me.meta});return;}
  if(m.t==='data'){if(m.dest&&!m.dest.includes(me.id))return;const p=me.remoteParticipants.get(m.from);if(!p)return;me.emit('dataReceived',new Uint8Array(m.data),p,0,m.topic);}};}
 mk(m){return {identity:m.from,name:m.name,metadata:m.meta,permissions:{canPublish:false},getTrackPublication:()=>undefined,trackPublications:new Map(),isSpeaking:false,audioLevel:0};}
 emit(ev,...a){(this.h[ev]||[]).forEach(f=>{try{f(...a)}catch(e){console.error(e)}});}
 on(ev,f){(this.h[ev]=this.h[ev]||[]).push(f);return this;}
 async connect(url,token){const p=JSON.parse(decodeURIComponent(escape(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))));this.id=p.sub;this.name=p.name;this.meta=p.metadata||'{}';
  this.localParticipant.identity=this.id;this.localParticipant.name=this.name;this.state='connected';bc.postMessage({t:'join',from:this.id,name:this.name,meta:this.meta});}
 disconnect(){this.state='disconnected';} startAudio(){return Promise.resolve();}}
Object.defineProperty(window,'LivekitClient',{value:{Room,RoomEvent,Track:{Source:{Microphone:'microphone',ScreenShare:'screen_share'}},AudioPresets:{speech:{}},DisconnectReason:{}},writable:false,configurable:false});
})();
