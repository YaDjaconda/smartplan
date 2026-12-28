// Minimal OOXML workbook. Inline strings keep user input separate from formulas.
function workbook(tables){
 const files={},ns='http://schemas.openxmlformats.org/',sheetNS=ns+'spreadsheetml/2006/main',rel=ns+'officeDocument/2006/relationships'
 const xml=(path,body)=>files[path]=fflate.strToU8('<?xml version="1.0" encoding="UTF-8"?>'+body)
 const relationships=rows=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+rows.map(([t,path],i)=>'<Relationship Id="r'+i+'" Type="'+rel+'/'+t+'" Target="'+path+'"/>').join('')+'</Relationships>'
 xml('_rels/.rels',relationships([['officeDocument','xl/workbook.xml']]))
 xml('xl/_rels/workbook.xml.rels',relationships(tables.map((_,i)=>['worksheet','worksheets/s'+i+'.xml'])))
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 xml('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/>'+tables.map((_,i)=>'<Override PartName="/xl/worksheets/s'+i+'.xml" ContentType="'+mime+'worksheet+xml"/>').join('')+'</Types>')
 xml('xl/workbook.xml','<workbook xmlns="'+sheetNS+'" xmlns:r="'+rel+'"><sheets>'+tables.map(([name],i)=>'<sheet name="'+esc(name)+'" sheetId="'+(i+1)+'" r:id="r'+i+'"/>').join('')+'</sheets></workbook>')
 const cell=v=>typeof v==='number'?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+esc(v).replace(/[\x00-\x08\x0b-\x1f]/g,'')+'</t></is></c>'
 tables.forEach(([,head,rows],i)=>xml('xl/worksheets/s'+i+'.xml','<worksheet xmlns="'+sheetNS+'"><cols><col min="1" max="'+head.length+'" width="32" customWidth="1"/></cols><sheetData>'+[head,...rows].map(row=>'<row>'+row.map(cell).join('')+'</row>').join('')+'</sheetData></worksheet>'))
 const a=document.createElement('a')
 a.download='SmartPlan.xlsx'
 a.href=URL.createObjectURL(new Blob([fflate.zipSync(files)],{type:mime+'sheet'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
