// Strict parser for quoted tab-delimited exports; no guessed source headers.
export function parseSalesTsv(input:string, required:readonly string[], maxRows=100000):Record<string,string>[] {
 if(input.length>32*1024*1024||!Number.isSafeInteger(maxRows)||maxRows<1||maxRows>100000)throw Error("Input limit");
 const rows:string[][]=[];let row:string[]=[],field="",quoted=false,closed=false;
 const push=()=>{if(field.length>65536||row.length>=256)throw Error("Field limit");row.push(field);field="";closed=false;};
 const finish=()=>{push();rows.push(row);row=[];if(rows.length>maxRows+1)throw Error("Row limit");};
 const s=input.replace(/^\uFEFF/,"");
 for(let i=0;i<s.length;i++){const c=s[i];
 if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
 if(c==='\t'){push();continue;}
 if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;finish();continue;}
 if(closed)throw Error("Unexpected character after quote");
 if(c==='"'){if(field.length)throw Error("Unexpected quote");quoted=true;}else field+=c;
 }
 if(quoted)throw Error("Unclosed quote");
 if(row.length||field.length||closed)finish();
 const headers=rows.shift();if(!headers||headers.some(h=>!h.trim())||new Set(headers).size!==headers.length||required.some(h=>!headers.includes(h)))throw Error("Invalid schema");
 return rows.map(r=>{if(r.length!==headers.length)throw Error("Row width mismatch");return Object.fromEntries(headers.map((h,i)=>[h,r[i]]));});
}
