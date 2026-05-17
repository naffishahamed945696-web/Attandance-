import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  Modal, StyleSheet, StatusBar, Dimensions, Linking,
  Platform, SafeAreaView, ActivityIndicator, Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SW, height: SH } = Dimensions.get('window');

// ── Themes ────────────────────────────────────────────────────────────────────
const THEMES = {
  light: {
    appBg:'#F0F4FF', headerBg:'#FFFFFF', calBg:'#FFFFFF', calBorder:'#D0D8FF',
    cellBg:'#FFFFFF', cellEmpty:'#EEF2FF', text:'#1A1A2E', subtext:'#555E7A',
    navBg:'#FFFFFF', navBorder:'#E0E6FF', navInact:'#9CA3AF', cardBg:'#FFFFFF',
    inputBg:'#F5F7FF', sectionBg:'#F0F4FF', dark:false, statusBar:'dark-content',
  },
  dark: {
    appBg:'#0F1020', headerBg:'#1E2130', calBg:'#1A1D2E', calBorder:'#2E3250',
    cellBg:'#1E2238', cellEmpty:'#161828', text:'#E8EAFF', subtext:'#8B93B8',
    navBg:'#1E2130', navBorder:'#2E3250', navInact:'#5A6080', cardBg:'#1E2238',
    inputBg:'#252840', sectionBg:'#252840', dark:true, statusBar:'light-content',
  },
};

// ── Colours ───────────────────────────────────────────────────────────────────
const C = {
  purple:'#A163F7', blue:'#6F88FC', cyan:'#45E3FF',
  red:'#E53935', green:'#43A047', dark:'#1E2130',
};

const LC = {
  VACATION:  { label:'Vacation Leave',  bg:'#1565C0', border:'#0D47A1', text:'#FFFFFF' },
  SICK:      { label:'Sick Leave',      bg:'#6A1B9A', border:'#4A148C', text:'#FFFFFF' },
  EMERGENCY: { label:'Emergency Leave', bg:'#F57F17', border:'#E65100', text:'#FFFFFF' },
  OVERTIME:  { label:'Overtime',        bg:'#E8F5E9', border:'#43A047', text:'#1B5E20' },
  HOLIDAY:   { label:'Holiday',         bg:'#B71C1C', border:'#7F0000', text:'#FFFFFF' },
};

const SIDES = [
  {key:'ALL',      label:'All',       color:'#78909C'},
  {key:'VACATION', label:'Vacation',  color:'#1565C0'},
  {key:'SICK',     label:'Sick',      color:'#6A1B9A'},
  {key:'EMERGENCY',label:'Emergency', color:'#F57F17'},
  {key:'OVERTIME', label:'Overtime',  color:'#43A047'},
  {key:'HOLIDAY',  label:'Holiday',   color:'#B71C1C'},
];

const MF  = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MS  = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DSA = ['S','M','T','W','T','F','S'];
const DFA = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ── Holidays ──────────────────────────────────────────────────────────────────
const HOLIDAYS = {};
[2024,2025,2026,2027,2028].forEach(y => {
  HOLIDAYS[y] = {
    [`${y}-01-01`]:"New Year's Day",
    [`${y}-01-14`]:"Makar Sankranti",
    [`${y}-01-15`]:"Pongal",
    [`${y}-01-26`]:"Republic Day",
    [`${y}-03-08`]:"Holi",
    [`${y}-04-14`]:"Ambedkar Jayanti",
    [`${y}-05-01`]:"Labour Day",
    [`${y}-08-15`]:"Independence Day",
    [`${y}-09-05`]:"Teacher's Day",
    [`${y}-10-02`]:"Gandhi Jayanti",
    [`${y}-11-14`]:"Children's Day",
    [`${y}-12-25`]:"Christmas Day",
  };
});

// ── Helpers ───────────────────────────────────────────────────────────────────
const today    = new Date();
const todayStr = fmtDate(today.getFullYear(), today.getMonth()+1, today.getDate());

function fmtDate(y,m,d){ return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }
function daysInMonth(y,m){ return new Date(y,m,0).getDate(); }
function firstDowShifted(y,m,ws){ return ((new Date(y,m-1,1).getDay()-ws)+7)%7; }
function buildRows(y,m,ws=0){
  const fd=firstDowShifted(y,m,ws), c=[];
  for(let i=0;i<fd;i++) c.push(null);
  for(let d=1;d<=daysInMonth(y,m);d++) c.push(d);
  const r=[];
  for(let i=0;i<c.length;i+=7) r.push(c.slice(i,i+7));
  while(r[r.length-1].length<7) r[r.length-1].push(null);
  return r;
}
function getDayLabels(ws, short=true){
  const a=short?DSA:DFA;
  return Array.from({length:7},(_,i)=>a[(ws+i)%7]);
}
function isSunCol(ci,ws){ return((ws+ci)%7)===0; }
function mSummary(data,y,m){
  const s={VACATION:0,SICK:0,EMERGENCY:0,OVERTIME:0,HOLIDAY:0,overtimeHours:0};
  Object.entries(data).forEach(([k,v])=>{
    const d=new Date(k);
    if(d.getFullYear()===y && d.getMonth()===m-1){
      s[v.type]=(s[v.type]||0)+1;
      s.overtimeHours+=v.overtimeHours||0;
    }
  });
  return s;
}
function makeDemo(year){
  const data={}, types=['OVERTIME','SICK','VACATION','EMERGENCY','HOLIDAY','OVERTIME','VACATION','SICK','OVERTIME'];
  let ti=0;
  for(let m=1;m<=12;m++)
    for(let d=1;d<=daysInMonth(year,m);d++){
      if(Math.random()>0.28) continue;
      const k=fmtDate(year,m,d), type=types[ti++%types.length];
      data[k]={type, overtimeHours:type==='OVERTIME'?+(Math.random()*4+1).toFixed(1):0, note:''};
    }
  return data;
}

// ── Splash Screen ─────────────────────────────────────────────────────────────
function SplashScreen({ onDone }) {
  const anim = new Animated.Value(0);
  const anim2 = new Animated.Value(0);
  const anim3 = new Animated.Value(0);

  useEffect(()=>{
    Animated.sequence([
      Animated.timing(anim,{toValue:1,duration:600,useNativeDriver:true}),
      Animated.timing(anim2,{toValue:1,duration:500,useNativeDriver:true}),
      Animated.timing(anim3,{toValue:1,duration:500,useNativeDriver:true}),
    ]).start();
    const t = setTimeout(onDone, 3000);
    return ()=>clearTimeout(t);
  },[]);

  const slide = (a) => ({
    opacity:a, transform:[{translateY:a.interpolate({inputRange:[0,1],outputRange:[30,0]})}]
  });

  return(
    <View style={{flex:1,backgroundColor:'#0D1B3E',alignItems:'center',justifyContent:'center',padding:24}}>
      <StatusBar barStyle="light-content" backgroundColor="#0D1B3E"/>
      {/* Animated circles */}
      <View style={{position:'absolute',width:300,height:300,borderRadius:150,backgroundColor:'rgba(111,136,252,0.06)',top:'5%',alignSelf:'center'}}/>
      <View style={{position:'absolute',width:220,height:220,borderRadius:110,backgroundColor:'rgba(69,227,255,0.04)',top:'9%',alignSelf:'center'}}/>

      {/* White card */}
      <Animated.View style={[{backgroundColor:'#fff',borderRadius:28,padding:32,width:'100%',alignItems:'center',shadowColor:'#000',shadowOpacity:0.3,shadowRadius:20,elevation:12},slide(anim)]}>
        {/* Illustration */}
        <View style={{width:180,height:180,borderRadius:90,backgroundColor:'#E3F2FD',alignItems:'center',justifyContent:'center',marginBottom:20,borderWidth:2.5,borderColor:'#90CAF9',borderStyle:'dashed'}}>
          <Text style={{fontSize:60}}>📋</Text>
          <View style={{position:'absolute',top:10,right:10,width:28,height:28,borderRadius:14,backgroundColor:'#43A047',alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:'#fff',fontWeight:'700',fontSize:14}}>✓</Text>
          </View>
          <View style={{position:'absolute',bottom:16,left:12}}>
            <Text style={{fontSize:28}}>📅</Text>
          </View>
          <View style={{position:'absolute',bottom:16,right:12}}>
            <Text style={{fontSize:28}}>🕐</Text>
          </View>
        </View>

        {/* App name */}
        <Animated.View style={slide(anim2)}>
          <Text style={{fontSize:32,fontWeight:'800',color:'#1A2F6E',textAlign:'center',lineHeight:36}}>Daily</Text>
          <Text style={{fontSize:32,fontWeight:'800',color:'#1565C0',textAlign:'center',lineHeight:36,marginBottom:8}}>Attendance</Text>
          <View style={{width:40,height:3,backgroundColor:'#1565C0',borderRadius:2,alignSelf:'center',marginBottom:20}}/>
        </Animated.View>

        {/* Powered by */}
        <Animated.View style={[{alignItems:'center',gap:8},slide(anim3)]}>
          <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
            <View style={{width:34,height:34,borderRadius:8,backgroundColor:'#1565C0',alignItems:'center',justifyContent:'center'}}>
              <Text style={{color:'#fff',fontWeight:'900',fontSize:16}}>N</Text>
            </View>
            <View>
              <Text style={{fontSize:10,color:'#888'}}>Powered by</Text>
              <Text style={{fontSize:13,fontWeight:'700',color:'#1A2F6E'}}>Nfs tech hube solution</Text>
            </View>
          </View>
          <View style={{backgroundColor:'#EEF2FF',borderRadius:20,paddingHorizontal:16,paddingVertical:4,marginTop:4}}>
            <Text style={{fontSize:12,color:'#1565C0',fontWeight:'600'}}>Version 2.2.1</Text>
          </View>
        </Animated.View>
      </Animated.View>

      {/* Loading dots */}
      <View style={{flexDirection:'row',gap:8,marginTop:24}}>
        {[0,1,2].map(i=>(
          <View key={i} style={{width:8,height:8,borderRadius:4,backgroundColor:'rgba(255,255,255,0.5)'}}/>
        ))}
      </View>
    </View>
  );
}

// ── Day Modal ─────────────────────────────────────────────────────────────────
function DayModal({visible,dateStr,existing,onSave,onClear,onClose,T}){
  const [type,setType]=useState('VACATION');
  const [ot,setOt]=useState('');
  const [note,setNote]=useState('');

  useEffect(()=>{
    if(visible){
      setType(existing?.type||'VACATION');
      setOt(existing?.overtimeHours?String(existing.overtimeHours):'');
      setNote(existing?.note||'');
    }
  },[visible,existing]);

  const label = dateStr ? new Date(dateStr).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}) : '';

  return(
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={{flex:1,backgroundColor:'rgba(0,0,0,0.65)',alignItems:'center',justifyContent:'center',padding:16}} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} onPress={e=>e.stopPropagation()} style={{backgroundColor:T.cardBg||'#fff',borderRadius:20,padding:22,width:'100%',maxWidth:360,shadowColor:'#000',shadowOpacity:0.4,shadowRadius:20,elevation:16}}>
          <Text style={{fontWeight:'700',fontSize:16,color:T.text,marginBottom:14}}>{label}</Text>

          <Text style={{fontSize:11,color:T.subtext,marginBottom:8}}>Attendance Type</Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:14}}>
            {Object.entries(LC).map(([k,v])=>(
              <TouchableOpacity key={k} onPress={()=>setType(k)}
                style={{borderWidth:2,borderColor:v.border,borderRadius:20,paddingHorizontal:12,paddingVertical:5,backgroundColor:type===k?v.bg:'transparent'}}>
                <Text style={{fontSize:11,fontWeight:'700',color:type===k?v.text:T.text}}>{v.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={{fontSize:11,color:T.subtext,marginBottom:4}}>Overtime (hours)</Text>
          <TextInput value={ot} onChangeText={setOt} keyboardType="decimal-pad" placeholder="0.0"
            placeholderTextColor={T.subtext}
            style={{borderWidth:1.5,borderColor:C.blue,borderRadius:10,padding:10,fontSize:14,color:T.text,backgroundColor:T.inputBg,marginBottom:10}}/>

          <Text style={{fontSize:11,color:T.subtext,marginBottom:4}}>Note</Text>
          <TextInput value={note} onChangeText={setNote} placeholder="Add a note..." multiline
            placeholderTextColor={T.subtext}
            style={{borderWidth:1.5,borderColor:T.calBorder,borderRadius:10,padding:10,fontSize:13,color:T.text,backgroundColor:T.inputBg,height:54,textAlignVertical:'top',marginBottom:16}}/>

          <View style={{flexDirection:'row',gap:10}}>
            <TouchableOpacity onPress={onClear} style={{flex:1,padding:12,borderRadius:12,borderWidth:1.5,borderColor:C.red,alignItems:'center'}}>
              <Text style={{color:C.red,fontWeight:'700',fontSize:13}}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{flex:1,padding:12,borderRadius:12,backgroundColor:T.inputBg,alignItems:'center'}}>
              <Text style={{color:T.subtext,fontWeight:'600',fontSize:13}}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={()=>onSave({type,overtimeHours:parseFloat(ot)||0,note})}
              style={{flex:2,padding:12,borderRadius:12,backgroundColor:C.purple,alignItems:'center'}}>
              <Text style={{color:'#fff',fontWeight:'700',fontSize:14}}>Save</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Month View ────────────────────────────────────────────────────────────────
function MonthView({year,month,data,onDayEdit,T,ws,onBack}){
  const [curM,setCurM]=useState(month);
  const [curY,setCurY]=useState(year);
  const [otRate,setOtRate]=useState('');
  const prev=()=>{if(curM===1){setCurM(12);setCurY(y=>y-1);}else setCurM(m=>m-1);};
  const next=()=>{if(curM===12){setCurM(1);setCurY(y=>y+1);}else setCurM(m=>m+1);};
  const rows=buildRows(curY,curM,ws);
  const dlF=getDayLabels(ws,false);
  const sum=mSummary(data,curY,curM);
  const cellW=Math.floor((SW-32)/7);
  const cellH=Math.min(52,Math.floor(260/rows.length));
  const totalOTRs=otRate?(parseFloat(otRate)*sum.overtimeHours).toFixed(2):null;

  const rptRows=[
    {key:'VACATION',  label:'Vacation Leave',  bg:LC.VACATION.bg,  text:LC.VACATION.text},
    {key:'SICK',      label:'Sick Leave',       bg:LC.SICK.bg,      text:LC.SICK.text},
    {key:'EMERGENCY', label:'Emergency Leave',  bg:LC.EMERGENCY.bg, text:LC.EMERGENCY.text},
    {key:'OVERTIME',  label:'Overtime',         bg:'#E8F5E9',       text:'#1B5E20'},
    {key:'HOLIDAY',   label:'Holiday',          bg:LC.HOLIDAY.bg,   text:LC.HOLIDAY.text},
  ];

  return(
    <ScrollView style={{flex:1,backgroundColor:T.appBg}} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={{backgroundColor:C.dark,paddingVertical:12,alignItems:'center'}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:20}}>
          <TouchableOpacity onPress={prev}><Text style={{color:C.cyan,fontSize:26,fontWeight:'300'}}>‹</Text></TouchableOpacity>
          <Text style={{color:'#fff',fontSize:22,fontWeight:'300',letterSpacing:2}}>{MF[curM-1]} {curY}</Text>
          <TouchableOpacity onPress={next}><Text style={{color:C.cyan,fontSize:26,fontWeight:'300'}}>›</Text></TouchableOpacity>
        </View>
      </View>

      {/* Day headers */}
      <View style={{flexDirection:'row',backgroundColor:'#252840'}}>
        {dlF.map((d,i)=>(
          <View key={i} style={{flex:1,alignItems:'center',paddingVertical:5}}>
            <Text style={{fontSize:9,fontWeight:'700',color:isSunCol(i,ws)?C.red:'#ccc'}}>{d}</Text>
          </View>
        ))}
      </View>

      {/* Calendar grid */}
      {rows.map((row,ri)=>(
        <View key={ri} style={{flexDirection:'row',borderBottomWidth:1,borderBottomColor:T.calBorder}}>
          {row.map((d,ci)=>{
            if(!d) return <View key={ci} style={{flex:1,height:cellH,backgroundColor:T.cellEmpty,borderRightWidth:0.5,borderRightColor:T.calBorder}}/>;
            const k=fmtDate(curY,curM,d),dd=data[k],lc=dd?LC[dd.type]:null;
            const isToday=k===todayStr,isSun=isSunCol(ci,ws),hasOT=(dd?.overtimeHours||0)>0;
            const hol=HOLIDAYS[curY]?.[k];
            let bg=T.cellBg;
            if(hol&&!lc) bg=T.dark?'#3E1A1A':'#FFEBEE';
            if(lc) bg=lc.bg==='transparent'?(T.dark?'#1E3320':'#F1FFF2'):lc.bg;
            const nc=lc&&lc.bg!=='transparent'?'#fff':isSun?C.red:isToday?C.red:T.text;
            const triSz=Math.min(cellH*0.44,20);
            return(
              <TouchableOpacity key={ci} onPress={()=>onDayEdit(k,dd)}
                style={{flex:1,height:cellH,backgroundColor:bg,borderRightWidth:0.5,borderRightColor:T.calBorder,
                  borderWidth:isToday?2:0,borderColor:C.red,overflow:'hidden'}}>
                <Text style={{padding:2,paddingLeft:3,fontSize:cellH>44?15:11,fontWeight:'600',color:nc,lineHeight:16}}>{d}</Text>
                {hol&&!lc&&<Text style={{position:'absolute',bottom:1,left:1,right:1,fontSize:5,color:T.dark?'#FF8A80':'#7B1FA2',fontWeight:'700'}} numberOfLines={1}>{hol}</Text>}
                {hasOT&&(
                  <View style={{position:'absolute',bottom:0,right:0,width:0,height:0,borderLeftWidth:triSz,borderBottomWidth:triSz,borderLeftColor:'transparent',borderBottomColor:'#43A047'}}>
                    <Text style={{position:'absolute',bottom:1,right:1,fontSize:5,color:'#fff',fontWeight:'700'}}>{dd.overtimeHours}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      {/* Legend */}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:4,padding:6,justifyContent:'center',backgroundColor:T.appBg,borderTopWidth:1,borderTopColor:T.calBorder}}>
        {Object.entries(LC).map(([k,v])=>(
          <View key={k} style={{backgroundColor:v.bg==='transparent'?'#E8F5E9':v.bg,borderWidth:1.5,borderColor:v.border,borderRadius:20,paddingHorizontal:8,paddingVertical:2}}>
            <Text style={{fontSize:9,color:v.bg==='transparent'?'#1B5E20':v.text,fontWeight:'700'}}>{v.label.replace(' Leave','')}</Text>
          </View>
        ))}
      </View>

      {/* Summary header */}
      <View style={{backgroundColor:C.dark,paddingVertical:8,paddingHorizontal:14}}>
        <Text style={{color:C.cyan,fontWeight:'700',fontSize:12,textAlign:'center'}}>📊 {MF[curM-1]} {curY} — Summary</Text>
      </View>

      {/* Summary grid */}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:1,backgroundColor:T.calBorder}}>
        {rptRows.map(r=>{
          const cnt=sum[r.key]||0;
          let val=cnt===0?'—':`${cnt} day${cnt>1?'s':''}`;
          if(r.key==='OVERTIME') val=sum.overtimeHours>0?`${sum.overtimeHours.toFixed(1)} hrs`:'—';
          return(
            <View key={r.key} style={{width:(SW-1)/2,backgroundColor:r.bg,padding:10,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
              <Text style={{fontSize:10,fontWeight:'600',color:r.text,flex:1,lineHeight:14}}>{r.label}</Text>
              <Text style={{fontSize:16,fontWeight:'900',color:r.text}}>{val}</Text>
            </View>
          );
        })}
      </View>

      {/* OT Calculator */}
      <View style={{backgroundColor:T.cardBg,margin:10,borderRadius:14,padding:14,borderWidth:1.5,borderColor:T.calBorder}}>
        <Text style={{fontWeight:'700',fontSize:13,color:T.text,marginBottom:10}}>⏰ Overtime Calculator</Text>
        <View style={{flexDirection:'row',gap:8,alignItems:'center',marginBottom:8}}>
          <View style={{flex:1}}>
            <Text style={{fontSize:10,color:T.subtext,marginBottom:3}}>OT Rate (₹/hr)</Text>
            <TextInput value={otRate} onChangeText={setOtRate} keyboardType="decimal-pad" placeholder="Enter rate..."
              placeholderTextColor={T.subtext}
              style={{borderWidth:1.5,borderColor:C.blue,borderRadius:8,padding:8,fontSize:13,color:T.text,backgroundColor:T.inputBg}}/>
          </View>
          <Text style={{fontSize:18,color:T.subtext,marginTop:18}}>×</Text>
          <View style={{flex:1}}>
            <Text style={{fontSize:10,color:T.subtext,marginBottom:3}}>Total OT Hrs</Text>
            <View style={{borderWidth:1.5,borderColor:T.calBorder,borderRadius:8,padding:8,backgroundColor:T.inputBg}}>
              <Text style={{fontSize:13,fontWeight:'700',color:C.green}}>{sum.overtimeHours.toFixed(1)} hrs</Text>
            </View>
          </View>
        </View>
        <View style={{backgroundColor:T.sectionBg,borderRadius:10,padding:12,borderWidth:1,borderColor:T.calBorder}}>
          <Text style={{fontSize:10,color:T.subtext,marginBottom:4}}>Formula: OT Rate × Total OT Hrs = Total ₹</Text>
          {totalOTRs
            ?<Text style={{fontSize:16,fontWeight:'900',color:C.purple}}>₹{parseFloat(otRate).toFixed(2)} × {sum.overtimeHours.toFixed(1)} = <Text style={{color:C.cyan}}>₹{totalOTRs}</Text></Text>
            :<Text style={{fontSize:13,color:T.subtext}}>Enter OT Rate to calculate earnings</Text>
          }
        </View>
      </View>
    </ScrollView>
  );
}

// ── Attendance Screen ─────────────────────────────────────────────────────────
function AttendanceScreen({year,setYear,data,setData,T,ws}){
  const [screen,setScreen]=useState('year');
  const [selM,setSelM]=useState(today.getMonth()+1);
  const [filter,setFilter]=useState('ALL');
  const [modal,setModal]=useState(null);
  const changeYear=y=>{setYear(y);setData(makeDemo(y));};
  const dl=getDayLabels(ws,true);
  const colW=Math.floor((SW-30)/3);

  return(
    <View style={{flex:1}}>
      {screen==='month' && (
        <View style={{backgroundColor:C.dark,flexDirection:'row',alignItems:'center',paddingHorizontal:14,paddingVertical:8,gap:10}}>
          <TouchableOpacity onPress={()=>setScreen('year')}>
            <Text style={{color:C.cyan,fontSize:20}}>←</Text>
          </TouchableOpacity>
          <Text style={{color:'#fff',fontSize:13,fontWeight:'600'}}>{year}</Text>
        </View>
      )}

      {screen==='year' && (
        <View style={{flex:1,flexDirection:'row'}}>
          <ScrollView style={{flex:1}} contentContainerStyle={{padding:4}}>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>
              {Array.from({length:12},(_,mi)=>{
                const m=mi+1,rows=buildRows(year,m,ws);
                return(
                  <TouchableOpacity key={mi} onPress={()=>{setSelM(m);setScreen('month');}}
                    style={{width:colW,backgroundColor:T.calBg,borderWidth:1.5,borderColor:T.calBorder,borderRadius:6,overflow:'hidden'}}>
                    <View style={{backgroundColor:T.sectionBg,borderBottomWidth:1,borderBottomColor:T.calBorder,alignItems:'center',paddingVertical:4}}>
                      <Text style={{color:C.red,fontWeight:'700',fontSize:11}}>{MS[mi]}</Text>
                    </View>
                    <View style={{flexDirection:'row',backgroundColor:T.sectionBg}}>
                      {dl.map((d,i)=>(
                        <View key={i} style={{flex:1,alignItems:'center'}}>
                          <Text style={{fontSize:6,fontWeight:'700',color:isSunCol(i,ws)?C.red:T.subtext}}>{d}</Text>
                        </View>
                      ))}
                    </View>
                    {rows.map((row,ri)=>(
                      <View key={ri} style={{flexDirection:'row'}}>
                        {row.map((d,ci)=>{
                          if(!d) return <View key={ci} style={{flex:1,aspectRatio:1,backgroundColor:T.cellEmpty}}/>;
                          const k=fmtDate(year,m,d),dd=data[k],lc=dd?LC[dd.type]:null;
                          const isToday=k===todayStr,isSun=isSunCol(ci,ws);
                          const show=!lc||filter==='ALL'||filter===dd?.type,hasOT=(dd?.overtimeHours||0)>0;
                          const hol=HOLIDAYS[year]?.[k];
                          let bg=T.cellBg;
                          if(hol&&!lc) bg=T.dark?'#3E1A1A':'#FFEBEE';
                          if(show&&lc) bg=lc.bg==='transparent'?(T.dark?'#1E3320':'#F1FFF2'):lc.bg;
                          const nc=show&&lc&&lc.bg!=='transparent'?'#fff':isToday?C.red:isSun?C.red:T.text;
                          return(
                            <View key={ci} style={{flex:1,aspectRatio:1,backgroundColor:bg,
                              borderWidth:isToday?1.5:0.5,borderColor:isToday?C.red:T.calBorder,overflow:'hidden',alignItems:'center',justifyContent:'center'}}>
                              <Text style={{fontSize:7.5,fontWeight:isToday?'800':'400',color:nc}}>{d}</Text>
                              {show&&hasOT&&(
                                <View style={{position:'absolute',bottom:0,right:0,width:0,height:0,borderLeftWidth:7,borderBottomWidth:7,borderLeftColor:'transparent',borderBottomColor:'#43A047'}}/>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    ))}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Side filters */}
          <View style={{width:22,borderLeftWidth:1.5,borderLeftColor:T.calBorder}}>
            {SIDES.map(s=>(
              <TouchableOpacity key={s.key} onPress={()=>setFilter(s.key)}
                style={{flex:1,backgroundColor:s.color,alignItems:'center',justifyContent:'center',
                  borderBottomWidth:1,borderBottomColor:'rgba(255,255,255,0.2)',
                  opacity:filter===s.key?1:0.6,borderLeftWidth:filter===s.key?4:0,borderLeftColor:'#fff'}}>
                <Text style={{fontSize:6,fontWeight:'700',color:'#fff',textTransform:'uppercase',transform:[{rotate:'270deg'}]}}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {screen==='month' && (
        <MonthView year={year} month={selM} data={data}
          onDayEdit={(k,dd)=>setModal({dateStr:k,existing:dd||null})}
          T={T} ws={ws} onBack={()=>setScreen('year')}/>
      )}

      <DayModal
        visible={!!modal}
        dateStr={modal?.dateStr||''}
        existing={modal?.existing}
        onSave={val=>{setData(p=>({...p,[modal.dateStr]:val}));setModal(null);}}
        onClear={()=>{setData(p=>{const n={...p};delete n[modal.dateStr];return n;});setModal(null);}}
        onClose={()=>setModal(null)}
        T={T}/>
    </View>
  );
}

// ── Salary Screen ─────────────────────────────────────────────────────────────
function SalaryScreen({T}){
  return(
    <View style={{flex:1,backgroundColor:T.appBg}}>
      <View style={{backgroundColor:T.cardBg,padding:12,borderBottomWidth:1,borderBottomColor:T.calBorder}}>
        <Text style={{fontWeight:'700',fontSize:14,color:T.text}}>💰 Salary Slip</Text>
        <Text style={{fontSize:11,color:T.subtext}}>mobaseindia.com</Text>
      </View>
      <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:20}}>
        <Text style={{fontSize:48,marginBottom:16}}>💰</Text>
        <Text style={{fontSize:16,fontWeight:'700',color:T.text,marginBottom:8}}>Salary Slip Portal</Text>
        <Text style={{fontSize:13,color:T.subtext,textAlign:'center',marginBottom:20}}>Tap below to open the Mobas India salary portal in your browser.</Text>
        <TouchableOpacity
          onPress={()=>Linking.openURL('https://www.mobaseindia.com/login.php')}
          style={{backgroundColor:C.purple,borderRadius:12,paddingHorizontal:24,paddingVertical:14,flexDirection:'row',alignItems:'center',gap:8}}>
          <Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>Open Salary Portal ↗</Text>
        </TouchableOpacity>
        <Text style={{fontSize:11,color:T.subtext,marginTop:12}}>mobaseindia.com/login.php</Text>
      </View>
    </View>
  );
}

// ── Calendar Screen ───────────────────────────────────────────────────────────
function CalendarScreen({T,ws}){
  const [calY,setCalY]=useState(today.getFullYear());
  const [calM,setCalM]=useState(today.getMonth());
  const prev=()=>{if(calM===0){setCalM(11);setCalY(y=>y-1);}else setCalM(m=>m-1);};
  const next=()=>{if(calM===11){setCalM(0);setCalY(y=>y+1);}else setCalM(m=>m+1);};
  const rows=buildRows(calY,calM+1,ws);
  const dlF=getDayLabels(ws,false);
  const holMap=HOLIDAYS[calY]||{};
  const RC=['#FFF8E1','#F3E5F5','#E8F5E9','#E3F2FD','#FBE9E7','#F1F8E9'];
  const RCD=['#1A1500','#1A001F','#001A05','#00101A','#1A0500','#061A00'];
  const cellH=Math.floor((SH-300)/rows.length);

  return(
    <View style={{flex:1,backgroundColor:T.appBg}}>
      {/* Header */}
      <View style={{backgroundColor:T.headerBg,padding:10,borderBottomWidth:1,borderBottomColor:T.calBorder,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <View style={{flexDirection:'row',gap:6}}>
          <TouchableOpacity onPress={()=>setCalY(y=>y-1)} style={{backgroundColor:T.sectionBg,borderWidth:1,borderColor:T.calBorder,borderRadius:6,paddingHorizontal:8,paddingVertical:3}}>
            <Text style={{color:T.text,fontSize:11}}>«{calY-1}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={prev} style={{backgroundColor:T.sectionBg,borderWidth:1,borderColor:T.calBorder,borderRadius:6,paddingHorizontal:8,paddingVertical:3}}>
            <Text style={{color:T.text,fontSize:11}}>‹</Text>
          </TouchableOpacity>
        </View>
        <View style={{alignItems:'center'}}>
          <Text style={{fontWeight:'800',fontSize:16,color:C.green,letterSpacing:1}}>{MF[calM].toUpperCase()}</Text>
          <Text style={{fontWeight:'700',fontSize:13,color:C.red}}>{calY}</Text>
        </View>
        <View style={{flexDirection:'row',gap:6}}>
          <TouchableOpacity onPress={next} style={{backgroundColor:T.sectionBg,borderWidth:1,borderColor:T.calBorder,borderRadius:6,paddingHorizontal:8,paddingVertical:3}}>
            <Text style={{color:T.text,fontSize:11}}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={()=>setCalY(y=>y+1)} style={{backgroundColor:T.sectionBg,borderWidth:1,borderColor:T.calBorder,borderRadius:6,paddingHorizontal:8,paddingVertical:3}}>
            <Text style={{color:T.text,fontSize:11}}>{calY+1}»</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Day headers */}
      <View style={{flexDirection:'row',backgroundColor:T.headerBg,borderBottomWidth:1.5,borderBottomColor:T.calBorder}}>
        {dlF.map((d,i)=>(
          <View key={i} style={{flex:1,alignItems:'center',paddingVertical:5}}>
            <Text style={{fontSize:10,fontWeight:'700',color:isSunCol(i,ws)?C.red:T.text}}>{d}</Text>
          </View>
        ))}
      </View>

      <ScrollView style={{flex:1}} showsVerticalScrollIndicator={false}>
        {rows.map((row,ri)=>(
          <View key={ri} style={{flexDirection:'row',borderBottomWidth:1,borderBottomColor:T.calBorder,minHeight:64}}>
            {row.map((d,ci)=>{
              if(!d) return <View key={ci} style={{flex:1,backgroundColor:T.cellEmpty,borderRightWidth:0.5,borderRightColor:T.calBorder}}/>;
              const k=fmtDate(calY,calM+1,d),hol=holMap[k],isToday=k===todayStr,isSun=isSunCol(ci,ws);
              const rc=T.dark?RCD[ri%RCD.length]:RC[ri%RC.length];
              const bg=hol?(T.dark?'#2A0A0A':'#EDE7F6'):isToday?(T.dark?'#1A1000':'#FFF9C4'):rc;
              const holC=T.dark?'#FF8A80':'#6A1B9A';
              return(
                <View key={ci} style={{flex:1,backgroundColor:bg,borderRightWidth:0.5,borderRightColor:T.calBorder,padding:5,minHeight:64}}>
                  {isToday&&<View style={{position:'absolute',inset:0,borderWidth:2.5,borderColor:C.red}}/>}
                  <Text style={{fontSize:18,fontWeight:hol?'700':'400',color:isSun?C.red:T.text,lineHeight:22}}>{d}</Text>
                  {hol&&<Text style={{fontSize:7,color:holC,fontWeight:'700',marginTop:2,lineHeight:10}}>{hol}</Text>}
                </View>
              );
            })}
          </View>
        ))}

        {/* Holiday list */}
        <View style={{backgroundColor:T.cardBg,borderTopWidth:1.5,borderTopColor:T.calBorder,padding:10}}>
          <Text style={{fontWeight:'700',fontSize:10,color:T.subtext,marginBottom:4}}>🎉 {MF[calM].toUpperCase()} {calY} HOLIDAYS</Text>
          {Object.entries(holMap).filter(([k])=>new Date(k).getMonth()===calM).length===0
            ?<Text style={{fontSize:11,color:T.subtext}}>No holidays this month</Text>
            :Object.entries(holMap).filter(([k])=>new Date(k).getMonth()===calM).map(([k,v])=>(
              <View key={k} style={{flexDirection:'row',gap:8,marginBottom:3}}>
                <Text style={{fontSize:11,color:C.red,fontWeight:'700',minWidth:28}}>{new Date(k).getDate()}</Text>
                <Text style={{fontSize:11,color:T.text}}>{v}</Text>
              </View>
            ))
          }
        </View>
      </ScrollView>
    </View>
  );
}

// ── Report Screen ─────────────────────────────────────────────────────────────
function ReportScreen({year,data,T}){
  const [fromY,setFromY]=useState(year),[fromM,setFromM]=useState(1);
  const [toY,setToY]=useState(year),[toM,setToM]=useState(12);
  const [otRate,setOtRate]=useState(''),[expanded,setExpanded]=useState({});
  const fromStr=fmtDate(fromY,fromM,1),toStr=fmtDate(toY,toM,daysInMonth(toY,toM));
  const totals={VACATION:[],SICK:[],EMERGENCY:[],OVERTIME:[],HOLIDAY:[]};
  Object.entries(data).forEach(([k,v])=>{if(k>=fromStr&&k<=toStr) totals[v.type]?.push({date:k,...v});});
  const rrows=[
    {key:'VACATION',  label:'Vacation Leave',  bg:LC.VACATION.bg,  text:LC.VACATION.text},
    {key:'SICK',      label:'Sick Leave',       bg:LC.SICK.bg,      text:LC.SICK.text},
    {key:'EMERGENCY', label:'Emergency Leave',  bg:LC.EMERGENCY.bg, text:LC.EMERGENCY.text},
    {key:'OVERTIME',  label:'Overtime',         bg:'#E8F5E9',       text:'#1B5E20'},
    {key:'HOLIDAY',   label:'Holiday',          bg:LC.HOLIDAY.bg,   text:LC.HOLIDAY.text},
  ];
  const totalOT=totals.OVERTIME.reduce((a,b)=>a+(b.overtimeHours||0),0);
  const totalOTRs=otRate?(parseFloat(otRate)*totalOT).toFixed(2):null;
  const fmtD=k=>{const d=new Date(k);return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`;};

  return(
    <ScrollView style={{flex:1,backgroundColor:T.appBg}}>
      <View style={{padding:12,backgroundColor:T.cardBg,borderBottomWidth:1,borderBottomColor:T.calBorder}}>
        <Text style={{fontWeight:'700',fontSize:14,color:T.text,marginBottom:10}}>📊 Attendance Report</Text>
        <View style={{flexDirection:'row',gap:10}}>
          {[{label:'From',yr:fromY,setYr:setFromY,mo:fromM,setMo:setFromM},{label:'To',yr:toY,setYr:setToY,mo:toM,setMo:setToM}].map((p,i)=>(
            <View key={i} style={{flex:1}}>
              <Text style={{fontSize:11,color:T.subtext,marginBottom:3}}>{p.label}</Text>
              <View style={{backgroundColor:T.inputBg,borderRadius:8,padding:8,borderWidth:1,borderColor:T.calBorder,flexDirection:'row',gap:4,alignItems:'center'}}>
                <Text style={{fontSize:13,fontWeight:'600',color:T.text}}>{p.yr}</Text>
                <Text style={{color:T.subtext}}>/</Text>
                <Text style={{fontSize:13,fontWeight:'600',color:T.text}}>{String(p.mo).padStart(2,'0')}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* OT Calculator */}
      <View style={{backgroundColor:T.cardBg,margin:10,borderRadius:12,padding:12,borderWidth:1.5,borderColor:T.calBorder}}>
        <Text style={{fontWeight:'700',fontSize:12,color:T.text,marginBottom:8}}>⏰ OT Earnings</Text>
        <View style={{flexDirection:'row',gap:8,alignItems:'center',marginBottom:8}}>
          <View style={{flex:1}}>
            <Text style={{fontSize:10,color:T.subtext,marginBottom:3}}>OT Rate (₹/hr)</Text>
            <TextInput value={otRate} onChangeText={setOtRate} keyboardType="decimal-pad" placeholder="Rate..."
              placeholderTextColor={T.subtext}
              style={{borderWidth:1.5,borderColor:C.blue,borderRadius:8,padding:8,fontSize:13,color:T.text,backgroundColor:T.inputBg}}/>
          </View>
          <Text style={{fontSize:16,color:T.subtext,marginTop:18}}>×</Text>
          <View style={{flex:1}}>
            <Text style={{fontSize:10,color:T.subtext,marginBottom:3}}>Total OT Hrs</Text>
            <View style={{borderWidth:1.5,borderColor:T.calBorder,borderRadius:8,padding:8,backgroundColor:T.inputBg}}>
              <Text style={{fontSize:13,fontWeight:'700',color:C.green}}>{totalOT.toFixed(1)} hrs</Text>
            </View>
          </View>
        </View>
        <View style={{backgroundColor:T.sectionBg,borderRadius:8,padding:10,borderWidth:1,borderColor:T.calBorder}}>
          <Text style={{fontSize:9,color:T.subtext,marginBottom:3}}>OT Rate × Total OT Hrs = Total ₹</Text>
          {totalOTRs
            ?<Text style={{fontSize:14,fontWeight:'900',color:C.purple}}>₹{parseFloat(otRate).toFixed(2)} × {totalOT.toFixed(1)} = <Text style={{color:C.cyan}}>₹{totalOTRs}</Text></Text>
            :<Text style={{fontSize:12,color:T.subtext}}>Enter rate to calculate</Text>
          }
        </View>
      </View>

      {rrows.map(r=>{
        const items=totals[r.key]||[],tOT=items.reduce((a,b)=>a+(b.overtimeHours||0),0),isOpen=expanded[r.key];
        let summary=items.length===0?'—':`${items.length} day${items.length>1?'s':''}`;
        if(r.key==='OVERTIME') summary=tOT>0?`${tOT.toFixed(1)} hrs`:'—';
        return(
          <View key={r.key}>
            <TouchableOpacity onPress={()=>setExpanded(p=>({...p,[r.key]:!p[r.key]}))}
              style={{flexDirection:'row',alignItems:'center',padding:14,backgroundColor:r.bg,borderBottomWidth:1,borderBottomColor:'rgba(255,255,255,0.4)'}}>
              <Text style={{fontSize:14,color:r.text,marginRight:10,transform:[{rotate:isOpen?'0deg':'-90deg'}]}}>∨</Text>
              <Text style={{flex:1,fontSize:13,fontWeight:'600',color:r.text}}>{r.label}</Text>
              <Text style={{fontSize:14,fontWeight:'800',color:r.text}}>{summary}</Text>
            </TouchableOpacity>
            {isOpen&&(
              <View style={{backgroundColor:r.bg+'cc'}}>
                {items.length===0?<Text style={{padding:10,paddingLeft:38,fontSize:12,color:'#888'}}>No records.</Text>
                  :items.map((item,i)=>(
                    <View key={i} style={{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:38,paddingVertical:6,borderBottomWidth:1,borderBottomColor:'rgba(255,255,255,0.3)'}}>
                      <Text style={{fontSize:11,color:r.text}}>{fmtD(item.date)}</Text>
                      <Text style={{fontSize:11,fontWeight:'700',color:r.text}}>{r.key==='OVERTIME'?`${item.overtimeHours}h`:'1 day'}</Text>
                    </View>
                  ))
                }
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

// ── Settings Screen ───────────────────────────────────────────────────────────
function SettingsScreen({theme,setThemeName,ws,setWs,T}){
  const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const themes=[{k:'light',l:'☀️ Light'},{k:'dark',l:'🌙 Dark'},{k:'system',l:'💻 System Default'}];
  return(
    <ScrollView style={{flex:1,backgroundColor:T.appBg}}>
      <View style={{padding:12}}>
        <Text style={{fontSize:11,fontWeight:'700',color:T.subtext,letterSpacing:1,marginBottom:6}}>THEME</Text>
        <View style={{backgroundColor:T.cardBg,borderRadius:12,overflow:'hidden',borderWidth:1,borderColor:T.calBorder}}>
          {themes.map((t,i)=>(
            <TouchableOpacity key={t.k} onPress={()=>setThemeName(t.k)}
              style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:14,
                borderBottomWidth:i<themes.length-1?1:0,borderBottomColor:T.calBorder,backgroundColor:T.cardBg}}>
              <Text style={{fontSize:14,color:T.text}}>{t.l}</Text>
              {theme===t.k&&<Text style={{color:C.purple,fontSize:18,fontWeight:'700'}}>✓</Text>}
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={{padding:12}}>
        <Text style={{fontSize:11,fontWeight:'700',color:T.subtext,letterSpacing:1,marginBottom:2}}>WEEK STARTS ON</Text>
        <Text style={{fontSize:12,color:T.subtext,marginBottom:8}}>Current: <Text style={{color:T.text,fontWeight:'700'}}>{days[ws]}</Text></Text>
        <View style={{backgroundColor:T.cardBg,borderRadius:12,overflow:'hidden',borderWidth:1,borderColor:T.calBorder}}>
          {days.map((d,i)=>(
            <TouchableOpacity key={d} onPress={()=>setWs(i)}
              style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:14,
                borderBottomWidth:i<days.length-1?1:0,borderBottomColor:T.calBorder,backgroundColor:T.cardBg}}>
              <Text style={{fontSize:14,color:T.text}}>{d} dayoff</Text>
              <View style={{width:22,height:22,borderWidth:2,borderColor:ws===i?C.green:'#ccc',borderRadius:4,
                backgroundColor:ws===i?C.green:'transparent',alignItems:'center',justifyContent:'center'}}>
                {ws===i&&<Text style={{color:'#fff',fontSize:13,fontWeight:'700'}}>✓</Text>}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={{padding:12,paddingBottom:30}}>
        <View style={{backgroundColor:T.cardBg,borderRadius:12,padding:16,borderWidth:1,borderColor:T.calBorder,alignItems:'center'}}>
          <Text style={{fontSize:36,marginBottom:8}}>📋</Text>
          <Text style={{fontWeight:'800',fontSize:16,color:T.text}}>Daily Attendance</Text>
          <Text style={{fontSize:12,color:T.subtext,marginTop:4}}>v2.2.1 · Nfs tech hube solution</Text>
        </View>
      </View>
    </ScrollView>
  );
}

// ── Bottom Nav ────────────────────────────────────────────────────────────────
function BottomNav({active,setActive,T}){
  const tabs=[
    {id:'attendance',icon:'📋',label:'Attendance'},
    {id:'salary',    icon:'💰',label:'Salary Slip'},
    {id:'calendar',  icon:'📅',label:'Calendar'},
    {id:'report',    icon:'📊',label:'Report'},
    {id:'settings',  icon:'⚙️', label:'Settings'},
  ];
  return(
    <View style={{backgroundColor:T.navBg,borderTopWidth:1,borderTopColor:T.navBorder,flexDirection:'row',paddingBottom:Platform.OS==='ios'?20:6,paddingTop:6}}>
      {tabs.map(tab=>{
        const isActive=active===tab.id;
        return(
          <TouchableOpacity key={tab.id} onPress={()=>setActive(tab.id)}
            style={{flex:1,alignItems:'center',justifyContent:'center',gap:3}}>
            {isActive
              ?<View style={{width:46,height:46,borderRadius:12,backgroundColor:C.purple,alignItems:'center',justifyContent:'center',shadowColor:C.purple,shadowOpacity:0.5,shadowRadius:8,elevation:6}}>
                <Text style={{fontSize:22}}>{tab.icon}</Text>
               </View>
              :<Text style={{fontSize:22,opacity:0.55}}>{tab.icon}</Text>
            }
            <Text style={{fontSize:8.5,fontWeight:isActive?'700':'500',color:isActive?C.purple:T.navInact}}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ── Root App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [splash,setSplash]       = useState(true);
  const [themeName,setThemeName] = useState('light');
  const [activeTab,setActiveTab] = useState('attendance');
  const [year,setYear]           = useState(today.getFullYear());
  const [data,setData]           = useState(()=>makeDemo(today.getFullYear()));
  const [ws,setWs]               = useState(0);

  const sysDark = typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;
  const T       = THEMES[themeName==='system'?(sysDark?'dark':'light'):themeName];

  if(splash) return <SplashScreen onDone={()=>setSplash(false)}/>;

  return(
    <SafeAreaView style={{flex:1,backgroundColor:T.appBg}}>
      <StatusBar barStyle={T.statusBar} backgroundColor={T.headerBg}/>
      {/* App title bar */}
      <View style={{backgroundColor:T.headerBg,paddingHorizontal:18,paddingVertical:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderBottomColor:T.navBorder}}>
        <Text style={{color:T.text,fontSize:11,fontWeight:'600'}}>9:03</Text>
        <Text style={{fontWeight:'700',fontSize:14,color:T.text}}>Daily Attendance</Text>
        <Text style={{color:T.subtext,fontSize:11}}>🔋</Text>
      </View>

      <View style={{flex:1,overflow:'hidden'}}>
        {activeTab==='attendance' && <AttendanceScreen year={year} setYear={setYear} data={data} setData={setData} T={T} ws={ws}/>}
        {activeTab==='salary'     && <SalaryScreen T={T}/>}
        {activeTab==='calendar'   && <CalendarScreen T={T} ws={ws}/>}
        {activeTab==='report'     && <ReportScreen year={year} data={data} T={T}/>}
        {activeTab==='settings'   && <SettingsScreen theme={themeName} setThemeName={setThemeName} ws={ws} setWs={setWs} T={T}/>}
      </View>

      <BottomNav active={activeTab} setActive={setActiveTab} T={T}/>
    </SafeAreaView>
  );
}
