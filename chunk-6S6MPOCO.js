function e(t){return Math.round((1-t.price/t.originalPrice)*100)}var n=(t,r)=>r>0&&t>0&&t<=r?Math.round((1-t/r)*100):0,i=t=>t.status!=="inactive"&&(t.stock??1)>0;export{e as a,n as b,i as c};
