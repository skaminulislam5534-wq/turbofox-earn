function loadUserData(){
  fetch(DB_URL+"/users/"+userId+".json").then(function(r){return r.json();}).then(function(d){
    if(d){
      userData.score=d.score||0;
      userData.tfox=d.tfox||0;
      userData.totalTfoxEarned=d.totalTfoxEarned||(d.tfox||0);
      userData.usd=d.usd||0;
      userData.refCount=d.refCount||0;
      userData.referredBy=d.referredBy||"";
      userData.tasks=d.tasks||{};
      if(d.weekKey===currentWeek){
        userData.weeklyRefs=d.weeklyRefs||0;
        userData.weekKey=currentWeek;
      }else{
        userData.weeklyRefs=0;
        userData.weekKey=currentWeek;
        saveData();
      }
    }else{
      if(startParam&&startParam!==userId){
        userData.referredBy=startParam;
        rewardReferrer(startParam);
      }
      saveData();
    }
    updateUI();
  }).catch(function(){updateUI();});
}

function rewardReferrer(refId){
  fetch(DB_URL+"/users/"+refId+".json").then(function(r){return r.json();}).then(function(d){
    if(d){
      var currentUsd=parseFloat(d.usd||0);
      var newUsd=parseFloat((currentUsd+REF_USD_REWARD).toFixed(2));
      var wRefs=(d.weekKey===currentWeek)?((d.weeklyRefs||0)+1):1;
      fetch(DB_URL+"/users/"+refId+".json",{
        method:"PATCH",
        body:JSON.stringify({
          usd:newUsd,
          refCount:(d.refCount||0)+1,
          weeklyRefs:wRefs,
          weekKey:currentWeek
        })
      });
    }
  });
}

function saveData(){
  clearTimeout(saveTimer);
  saveTimer=setTimeout(function(){
    fetch(DB_URL+"/users/"+userId+".json",{method:"PUT",body:JSON.stringify(userData)});
  },600);
}

function copyRefLink(){
  var link=p+"t"+".me/TurboFoxTap_bot/earn?startapp="+userId;
  if(navigator.clipboard)navigator.clipboard.writeText(link);
  alert("Invite Link Copied!\n"+link);
}

function convertCoins(){
  if(userData.score<100){alert("Minimum 100 Coins required!");return;}
  var earned=Math.floor(userData.score/100);
  userData.score%=100;
  userData.tfox+=earned;
  userData.totalTfoxEarned=(userData.totalTfoxEarned||0)+earned;
  saveData();updateUI();
  alert("You received "+earned+" TFOX!");
}

function withdrawUsd(){
  var usdVal=parseFloat(userData.usd||0);
  if(usdVal<MIN_USD_WITHDRAW){
    alert("Minimum $10.00 USD (200 Referrals) required to withdraw! Your balance: $"+usdVal.toFixed(2));
    return;
  }
  if(!tonConnectUI||!tonConnectUI.connected){
    alert("Please connect your TON Wallet at the top first to receive USDT/USD payout!");
    return;
  }
  fetch(DB_URL+"/usd_withdrawals/"+userId+"_"+Date.now()+".json",{
    method:"PUT",
    body:JSON.stringify({
      userId:userId,
      name:firstName,
      amountUsd:usdVal.toFixed(2),
      refCount:userData.refCount,
      wallet:tonConnectUI.account.address,
      status:"pending",
      time:new Date().toLocaleString()
    })
  });
  userData.usd=0;
  saveData();updateUI();
  alert("🎉 Withdrawal Request Submitted!\n\n$"+usdVal.toFixed(2)+" USD will be sent to your connected wallet soon.");
}

function withdrawTokens(){
  if(!tonConnectUI||!tonConnectUI.connected){alert("Connect TON Wallet first!");return;}
  if(userData.tfox<10){alert("Minimum 10 TFOX required for Airdrop eligibility!");return;}
  fetch(DB_URL+"/airdrop_wallets/"+userId+".json",{
    method:"PUT",
    body:JSON.stringify({
      userId:userId,
      name:firstName,
      tfox:userData.tfox,
      refCount:userData.refCount,
      wallet:tonConnectUI.account.address,
      time:new Date().toLocaleString()
    })
  });
  alert("🎉 Airdrop Wallet Registered!\n\nYour "+userData.tfox+" TFOX is locked for the upcoming Airdrop distribution!");
}

function switchSubTab(sectionId, btn){
  document.getElementById("topSection").style.display="none";
  document.getElementById("referSection").style.display="none";
  document.getElementById("subTopBtn").classList.remove("active");
  document.getElementById("subReferBtn").classList.remove("active");
  
  document.getElementById(sectionId).style.display="block";
  btn.classList.add("active");
  if(sectionId==="topSection") loadLeaderboard();
}

function switchTab(id,btn){
  var currentTab=document.querySelector(".tab-content.active");
  if(currentTab && currentTab.id===id) return;

  document.querySelectorAll(".tab-content").forEach(function(e){e.classList.remove("active");});
  document.querySelectorAll(".nav-btn").forEach(function(e){e.classList.remove("active");});
  document.getElementById(id).classList.add("active");
  btn.classList.add("active");

  if(id==="leaderboardTab"){
    switchSubTab("topSection", document.getElementById("subTopBtn"));
  }

  var now=Date.now();
  if(now - lastTabAdTime > 7000){
    lastTabAdTime=now;
    showSingleAd(null, null);
  }
}

function loadLeaderboard(){
  var list=document.getElementById("leaderboardList");
  list.innerHTML="<p style='font-size:12px;color:#ccc'>Loading...</p>";
  fetch(DB_URL+"/users.json").then(function(r){return r.json();}).then(function(d){
    if(!d){list.innerHTML="<p style='font-size:12px'>No players yet!</p>";return;}
    var arr=[];
    for(var k in d){
      if(d[k]&&d[k].name){
        var wRefs=(d[k].weekKey===currentWeek)?(d[k].weeklyRefs||0):0;
        var wUsd=(wRefs*REF_USD_REWARD).toFixed(2);
        arr.push({name:d[k].name,refs:wRefs,usd:wUsd});
      }
    }
    arr.sort(function(a,b){return b.refs-a.refs;});
    var top10=arr.slice(0,10),html="";
    top10.forEach(function(u,i){
      var medal=i===0?"🥇":(i===1?"🥈":(i===2?"🥉":"#"+(i+1)));
      var isTop3=i<3;
      var cls=isTop3?"lb-item lb-top3":"lb-item";
      var badge=isTop3?" <span style='font-size:10px;background:#ffd700;color:#000;padding:1px 5px;border-radius:4px;font-weight:bold'>Winner</span>":"";
      html+="<div class='"+cls+"'>"
           +"<span><b>"+medal+"</b> "+u.name+badge+"</span>"
           +"<span style='color:#00e676;font-weight:bold'>"+u.refs+" Refs • <b style='color:#4caf50'>$"+u.usd+"</b></span>"
           +"</div>";
    });
    list.innerHTML=html||"<p style='font-size:12px'>No referrals this week yet!</p>";
  }).catch(function(){list.innerHTML="<p style='font-size:12px;color:#ff5252'>Failed to load</p>";});
}

function updateUI(){
  var usdVal=parseFloat(userData.usd||0).toFixed(2);

  document.getElementById("score").innerText=userData.score;
  document.getElementById("tfoxBalance").innerText=userData.tfox;
  document.getElementById("usdBalance").innerText=usdVal;
  document.getElementById("totalEarnedTfox").innerText=userData.totalTfoxEarned||userData.tfox;
  document.getElementById("walletUsd").innerText=usdVal;
  
  document.getElementById("refCount").innerText=userData.refCount||0;
  document.getElementById("weeklyRefCount").innerText=userData.weeklyRefs||0;
  document.getElementById("refUsdEarned").innerText="$"+usdVal;
  
  document.getElementById("energy").innerText=energy;
  document.getElementById("energyFill").style.width=(energy/maxEnergy*100)+"%";

  if(userData.tasks["task1"]){
    var b1=document.getElementById("task1Btn");b1.innerText="Done";b1.disabled=true;
  }
  var today=new Date().toDateString();
  var b2=document.getElementById("task2Btn");
  if(userData.tasks["daily_checkin"]===today){
    b2.innerText="Done";b2.disabled=true;
  }else{
    b2.innerText="Claim";b2.disabled=false;
  }
  if(userData.tasks["secret_"+DAILY_CODE]){
    var sb=document.getElementById("secretBtn");sb.innerText="Done";sb.disabled=true;
  }
}

setInterval(function(){
  if(energy<maxEnergy){
    energy+=1;
    document.getElementById("energy").innerText=energy;
    document.getElementById("energyFill").style.width=(energy/maxEnergy*100)+"%";
  }
},1500);
