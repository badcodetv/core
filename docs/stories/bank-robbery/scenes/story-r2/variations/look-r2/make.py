# Look test round 2: helmets (Kai 2026-12-02: "motorcycle helmets of a single colour with really cool reflective visor ... so different to the balaclava").
# Same 16 frames as look-r1; a direct edit of each prompt (costume change, not a new shot), plus the round-1 scanner faults.
import json
H='scuffed, ordinary full-face motorcycle helmet'
R={
'BR1-a':[('each wears a cheap rib-knit acrylic ski mask over the whole head, tucked into the collar, one wide eye slit showing real eyes, solid flat knit over nose and mouth, gloves to match','each wears a '+H+' in one flat matt colour, dark mirrored visor down so no face shows, leather gloves to match'),('the brightest thing, casting','the brightest thing, glinting in every visor, casting'),('A blackboard of chalk lines and arrows','A blackboard of plain chalk lines and arrows')],
'BR1-b':[('cheap knitted ski masks pulled over the whole head into the collar, one wide eye slit, plain flat knit over nose and mouth, matching gloves','scuffed, ordinary full-face motorcycle helmets in flat matt colours, dark mirrored visors down, matching leather gloves'),('A chalk blackboard of lines and arrows','A chalk blackboard of plain lines and arrows')],
'BR2-a':[('cheap ribbed acrylic ski masks, flat red and flat blue, tucked into the collar, one wide eye slot showing real, wary eyes, unbroken knit over nose and mouth. Each stares stiffly away from the other.','scuffed, ordinary full-face motorcycle helmets, flat matt red and flat matt blue, dark mirrored visors down. Each helmet is turned stiffly away from the other.')],
'BR2-b':[('cheap ribbed acrylic ski masks, flat red and flat blue, tucked into the collar, the knit fuzzy and pilled, one wide eye slot showing real eyes fixed on the biscuit.','scuffed, ordinary full-face motorcycle helmets, flat matt red and flat matt blue, dark mirrored visors down and tipped towards the biscuit, the bulb reflected in each.')],
'BR3-a':[('a cheap knitted ski mask in small black-and-white check pulled over his whole head and tucked into his collar, closed over nose and mouth, one wide opening across his real eyes, matching checked gloves','a '+H+' painted in small black-and-white check, dark mirrored visor down, matching checked leather gloves'),('Eyes on the papers','Visor tipped to the papers')],
'BR3-b':[('a cheap knitted ski mask in black-and-white check pulled over his head and tucked into his collar, closed over nose and mouth, one wide opening across his real eyes, matching checked gloves','a '+H+' painted in black-and-white check, dark mirrored visor down, matching checked leather gloves'),('He glances sideways at them','His visor turns sideways to them')],
'BR4-a':[('one in a plain red knitted ski mask and red gloves, one in blue','one in a flat matt red full-face motorcycle helmet and red gloves, one in blue'),('Work coats, a pushchair, a dog','A loose crowd of separate people in work coats, a pushchair, a dog'),('police in plain yellow high-visibility jackets','a thin line of police in plain unmarked yellow high-visibility jackets')],
'BR4-b':[('plain red knitted ski mask and red gloves, blue mask and blue gloves','flat matt red full-face motorcycle helmet and red gloves, blue helmet and blue gloves'),("masked men's",'helmeted men\'s')],
'BR5-a':[('a plain pink knitted ski mask tucked into his collar with one wide eye slit and solid knit over nose and mouth, pink gloves','a '+H+' in flat matt pink, dark mirrored visor down, pink gloves'),('small black-and-white check knitted mask and matching gloves','full-face helmet in small black-and-white check and matching gloves'),('plain yellow hi-vis jacket','plain unmarked yellow hi-vis jacket')],
'BR5-b':[('a plain pink knitted ski mask tucked into his collar, one wide eye opening, solid knit over nose and mouth, pink gloves','a '+H+' in flat matt pink, dark mirrored visor down, pink gloves'),('small black-and-white check knitted mask and matching gloves','full-face helmet in small black-and-white check and matching gloves'),('plain yellow hi-vis jacket','plain unmarked yellow hi-vis jacket')],
'BR6-a':[('cheap knitted ski masks tucked into collars, one wide slot across the eyes:','scuffed, ordinary full-face motorcycle helmets, dark mirrored visors down:'),('mask pink','helmet pink')],
'BR6-b':[('cheap knitted ski masks tucked into collars, one wide slot across the eyes:','scuffed, ordinary full-face motorcycle helmets, dark mirrored visors down:'),('mask pink','helmet pink')],
'BR7-a':[('A pink knitted glove','A pink leather motorcycle glove')],
'BR7-b':[('A pink-gloved hand','A hand in a pink leather motorcycle glove')],
'BR8-a':[('a pink knitted ski mask and pink gloves on the man in a long black overcoat, red mask and red gloves, blue mask and blue gloves, a small black-and-white check mask with matching gloves, each mask tucked into a white collar.','a flat matt pink full-face motorcycle helmet and pink gloves on the man in a long black overcoat, red helmet and red gloves, blue helmet and blue gloves, a small black-and-white check helmet with matching gloves.')],
'BR8-b':[('pink knitted ski mask with pink gloves and a long black overcoat, red mask and red gloves, blue mask and blue gloves, small black-and-white check mask and checked gloves, the knit tucked into white collars.','flat matt pink full-face motorcycle helmet with pink gloves and a long black overcoat, red helmet and red gloves, blue helmet and blue gloves, small black-and-white check helmet and checked gloves.')],
}
mb=json.load(open('moodboard.json'))
jobs=[];rows=[]
for beat,i,look,p in [r[:4] for r in mb if r[1] in R]:
    for a,b in R[i]:
        assert p.count(a)==1,(i,a); p=p.replace(a,b)
    assert 'mask' not in p and 'knit' not in p,(i,p)
    k=i.replace('BR','BRH')
    rows.append([beat,k,'helmet',p])
    jobs.append({"kind":"image","key":k,"model":"Nano Banana 2.1","aspect":"16:9","numOutputs":1,"outPath":f"/mnt/d/badcode-videos/bank-robbery-story/story-r2/moodboard/{k}.jpg","why":"Kai 2026-12-02: helmets instead of ski masks, so the gang can never be mistaken for BadCode's balaclava","prompt":p})
json.dump(jobs,open('variations/look-r2/jobs.json','w'),indent=1,ensure_ascii=False)
json.dump(mb+rows,open('moodboard.json','w'),indent=1,ensure_ascii=False)
print(len(jobs))
