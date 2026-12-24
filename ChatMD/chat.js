(() => {
 const host = document.createElement('div')
 document.body.append(host)
 const ui = host.attachShadow({mode:'open'})
 ui.innerHTML = `<style>
 :host{all:initial;position:fixed;right:14px;top:18%;z-index:2147483647;color:#f5efff;font:14px/1.4 system-ui;color-scheme:dark}
 section{background:#211e2c;border:1px solid #9664cf;border-radius:13px;padding:8px;box-shadow:0 6px 24px #0004}
 main{width:min(345px,80vw)}
 header,footer{display:flex;align-items:center;gap:6px}
 strong{flex:1} button,select{font:inherit;color:#debaff;background:#342948;border:1px solid #8154b5;border-radius:7px;padding:6px;cursor:pointer}
 button:hover:enabled{background:#53377c}button:disabled{opacity:.45;cursor:default}
 footer button{flex:1;font-weight:650;white-space:nowrap}
 #save:enabled{background:#773bc9;color:white}
 #rows{overflow:auto;max-height:43vh;margin:8px 0}
 label{display:flex;align-items:start;gap:6px;padding:8px 2px;border-top:1px solid #ffffff24;cursor:pointer}
 input{accent-color:#bc82ff}span{white-space:pre-wrap;overflow-wrap:anywhere;max-height:7em;overflow:auto;flex:1}
 p{color:#d1c7df;margin:8px 0;font-size:13px}
 </style><section><main hidden><header><strong>ChatMD</strong><button id="all">Select all</button><button id="none">Clear</button><button id="scan">Rescan</button></header>
 <p>Only loaded messages appear. Missing one? Highlight its text on the page, then click Add highlight.</p>
 <button id="add">+ Add highlight</button><p role="status"></p><div id="rows"></div></main>
 <footer><button id="open">SELECT</button><button id="save" disabled>EXPORT MD</button></footer></section>`
 const $ = s => ui.querySelector(s)
 const md = new TurndownService({headingStyle:'atx',codeBlockStyle:'fenced'})
 md.use(turndownPluginGfm.gfm)
 md.addRule('block',{filter:'pre',replacement(_,pre){
   const code = pre.querySelector('code') || pre
   const lang = code.className.match(/language-([\w#+.-]+)/)?.[1] || ''
   const body = code.textContent.replace(/\n$/,'')
   const fence = '`'.repeat(Math.max(3,...(body.match(/`+/g)||[]).map(s=>s.length+1)))
   return '\n\n'+fence+lang+'\n'+body+'\n'+fence+'\n\n'
 }})
 function convert(node,role){
   const box = document.createElement('div')
   box.append(node.cloneNode(true))
   box.querySelectorAll('button,svg,script,style,textarea,[hidden],[aria-hidden=true],.sr-only,[role=toolbar]').forEach(e=>e.remove())
   box.querySelectorAll('img').forEach(i=>i.replaceWith('['+(i.alt||'Image')+']'))
   if(role==='User' && !box.querySelector('p,pre,code,li')) {
     box.querySelectorAll('br').forEach(b=>b.replaceWith('\n'))
     return box.textContent.trim()
   }
   return md.turndown(box).trim() || box.textContent.trim()
 }
 let items=[], path=location.pathname
 function update(){
   const n=items.filter(x=>x.checked).length
   $('#save').disabled=!n
   $('#save').textContent='EXPORT MD'+(n?' ('+n+')':'')
   $('p[role]').textContent=items.length ? n+' of '+items.length+' selected' : 'No messages detected. Try Add highlight.'
 }
 function render(){
   $('#rows').replaceChildren()
   for(const item of items){
     const row=document.createElement('label')
     row.innerHTML='<input type="checkbox"><select aria-label="Speaker"><option>User</option><option>Assistant</option><option>Message</option></select><span></span>'
     const [check,who,preview]=row.children
     check.checked=item.checked
     check.onchange=()=>{item.checked=check.checked;update()}
     who.value=item.role
     who.onchange=()=>item.role=who.value
     preview.textContent=item.text
     $('#rows').append(row)
   }
   update()
 }
 function scan(){
   const root=document.querySelector('main,[role=main]')||document.body
   const selector='[data-message-author-role],[data-turn="user"],[data-turn="assistant"],[data-testid="user-message"],[data-testid="assistant-message"],.user-message,.assistant-message'
   const fallback='article,[data-testid^="conversation-turn-"],.markdown,.prose,.whitespace-pre-wrap'
   const found=[]
   for(const el of root.querySelectorAll(selector+','+fallback)){
     if(!el.getClientRects().length||el.closest('nav,aside,form,[contenteditable=true],[hidden],[aria-hidden=true]'))continue
     if(el.querySelector(selector)||el.parentElement.closest(selector) && !el.matches(selector))continue
     if(!el.matches(selector)&&el.parentElement.closest(fallback))continue
     const hint=el.dataset.messageAuthorRole||el.dataset.turn||el.dataset.testid||el.className
     const role=/user/i.test(hint)?'User':/assistant|markdown|prose/i.test(hint)?'Assistant':'Message'
     const text=convert(el,role)
     if(text){
       const range=document.createRange()
       range.selectNodeContents(el)
       found.push({text,role,range,checked:false})
     }
   }
   items=found
   render()
 }
 $('#open').onclick=()=>{
   $('main').hidden=!$('main').hidden
   $('#open').textContent=$('main').hidden?'SELECT':'HIDE'
   if(!$('main').hidden&&!items.length)scan()
 }
 $('#scan').onclick=()=>{if(!items.some(i=>i.checked)||confirm('Replace this list and discard selections?'))scan()}
 for(const id of ['all','none']) $('#'+id).onclick=()=>{
   items.forEach(i=>i.checked=id==='all')
   render()
 }
 $('#add').onmousedown=e=>e.preventDefault()
 $('#add').onclick=()=>{
   const s=window.getSelection()
   if(!s.rangeCount||s.isCollapsed){$('p[role]').textContent='Highlight some chat text first.';return}
   const range=s.getRangeAt(0).cloneRange()
   const text=convert(range.cloneContents(),'Message')
   if(!text)return
   const item={text,role:'Message',range,checked:true}
   const idx=items.findIndex(i=>range.compareBoundaryPoints(Range.START_TO_START,i.range)<0)
   items.splice(idx<0?items.length:idx,0,item)
   render()
   $('#rows').children[items.indexOf(item)].scrollIntoView({block:'nearest'})
   s.removeAllRanges()
 }
 $('#save').onclick=()=>{
   const output=items.filter(i=>i.checked).map(i=>'## '+i.role+'\n\n'+i.text).join('\n\n---\n\n')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([output+'\n'],{type:'text/markdown;charset=utf-8'}))
   a.download='ChatMD-'+new Date().toISOString().replace(/[:.]/g,'-')+'.md'
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 setInterval(()=>{
   if(path!==location.pathname){
     path=location.pathname
     items=[]
     render()
     $('main').hidden=true
     $('#open').textContent='SELECT'
   }
   if(!host.isConnected)document.body.append(host)
 },500)
})()
