// packs/toeic.js — 內建多益（TOEIC）練習題庫
// 全部為原創題目，依多益常考的職場情境、單字與文法編寫，並非官方試題。
// 單字表會自動產生三種題型：英→中、中→英、看中文拼英文。

// 格式：英文|詞性|中文|類別|同義群組（同一群組的字不會互相當干擾選項）
const VOCAB = `
agenda|n.|議程|m
memo|n.|備忘錄|o
deadline|n.|截止期限|o
supervisor|n.|主管、監督者|h|boss
colleague|n.|同事|h
department|n.|部門|o
headquarters|n.|總部|o
branch|n.|分店、分公司|o|branch
subsidiary|n.|子公司|o|branch
receptionist|n.|接待員|o
stationery|n.|文具|o
supplies|n.|用品、補給品|o
photocopier|n.|影印機|o
document|n.|文件|o|doc
attachment|n.|附件|o
draft|n.|草稿|o
correspondence|n.|往來信件|o
procedure|n.|程序|o
regulation|n.|規定|o|rule
policy|n.|政策、規定|o|rule
compliance|n.|遵守|o
revise|v.|修訂|o|edit
submit|v.|提交|o
approve|v.|批准|o|allow
authorize|v.|授權|o|allow
comply|v.|遵守|o
assign|v.|指派|h|give
delegate|v.|委派|h|give
coordinate|v.|協調|m
schedule|v.|安排時間|m|sched
reschedule|v.|重新安排時間|m|sched
postpone|v.|延後|m|delay
cancel|v.|取消|m
attend|v.|出席|m
facilitate|v.|促進、使便利|m
brainstorm|v.|腦力激盪|m
announce|v.|宣布|m|tell
notify|v.|通知|m|tell
confirm|v.|確認|m
remind|v.|提醒|m
minutes|n.|會議紀錄|m
conference|n.|會議、研討會|m|meet
seminar|n.|研討會|m|meet
workshop|n.|工作坊|m|meet
presentation|n.|簡報|m
handout|n.|講義|m
venue|n.|場地|m
participant|n.|參加者|m
consensus|n.|共識|m
proposal|n.|提案|m
feedback|n.|回饋意見|m
announcement|n.|公告|m
recruit|v.|招募|h|hire
hire|v.|僱用|h|hire
employ|v.|僱用|h|hire
interview|v.|面試|h
promote|v.|使升遷；推銷|h
resign|v.|辭職|h|quit
retire|v.|退休|h|quit
dismiss|v.|解僱|h
evaluate|v.|評估|h|eval
applicant|n.|應徵者|h|cand
candidate|n.|候選人|h|cand
resume|n.|履歷|h
employee|n.|員工|h
employer|n.|雇主|h
personnel|n.|人事；全體員工|h
payroll|n.|薪資名冊|h
salary|n.|薪水|h|pay
wage|n.|工資（時薪、日薪）|h|pay
bonus|n.|獎金|h
benefits|n.|福利|h
promotion|n.|升遷；促銷|h
qualification|n.|資格|h
appraisal|n.|考核、評估|h|eval
orientation|n.|新進人員說明會|h
trainee|n.|受訓者|h
intern|n.|實習生|h
probation|n.|試用期|h
vacancy|n.|職缺；空房|h
position|n.|職位|h
shift|n.|輪班|h
overtime|n.|加班|h
absence|n.|缺席|h
reference|n.|推薦信；參考|h
qualified|adj.|有資格的|h|able
eligible|adj.|有資格的|h|able
experienced|adj.|有經驗的|h
punctual|adj.|準時的|h
diligent|adj.|勤勉的|h
competent|adj.|能幹的|h|able
budget|n.|預算|f
expense|n.|費用、開支|f|cost
expenditure|n.|支出|f|cost
revenue|n.|營收|f|income
profit|n.|利潤|f|income
loss|n.|虧損|f
invoice|n.|發票、請款單|f|bill
receipt|n.|收據|f
deposit|n.|存款；訂金|f
balance|n.|餘額|f
account|n.|帳戶|f
transaction|n.|交易|f|deal
audit|n.|稽核、查帳|f
accountant|n.|會計師|f
tax|n.|稅|f
estimate|n.|估價、估計|f|quote
investor|n.|投資者|f|inv
shareholder|n.|股東|f|inv
dividend|n.|股利|f
asset|n.|資產|f
debt|n.|債務|f|debt
loan|n.|貸款|f|debt
interest|n.|利息；興趣|f
merger|n.|合併|f
acquisition|n.|收購|f
reimburse|v.|核銷、償還（費用）|f|repay
withdraw|v.|提款；撤回|f
invest|v.|投資|f
afford|v.|負擔得起|f
fiscal|adj.|財政的；會計年度的|f
quarterly|adj.|每季的|f
annual|adj.|每年的|f
lucrative|adj.|有利可圖的|f|profit
economical|adj.|節省的、經濟的|f|cheap
advertise|v.|做廣告|s|adv
launch|v.|推出（新產品）|s
target|v.|以…為目標|s
sponsor|v.|贊助|s
endorse|v.|代言；背書|s
negotiate|v.|協商、談判|s
advertisement|n.|廣告|s|adv
campaign|n.|活動（宣傳）|s
brochure|n.|宣傳手冊|s|book
catalog|n.|型錄|s|book
discount|n.|折扣|s|disc
coupon|n.|優惠券|s|disc
voucher|n.|兌換券|s|disc
competitor|n.|競爭對手|s
survey|n.|調查|s
consumer|n.|消費者|s|cust
demand|n.|需求|s
retail|n.|零售|s
wholesale|n.|批發|s
merchandise|n.|商品|s|goods
contract|n.|合約|s|agree
agreement|n.|協議|s|agree
terms|n.|條款|s
deal|n.|交易、協議|s|deal
representative|n.|代表、業務員|s
commission|n.|佣金|s
reputation|n.|聲譽|s
brand|n.|品牌|s
quote|n.|報價|s|quote
competitive|adj.|有競爭力的|s
promising|adj.|有前途的|s
innovative|adj.|創新的|s
affordable|adj.|價格實惠的|s|cheap
client|n.|客戶|c|cust
customer|n.|顧客|c|cust
complaint|n.|抱怨、投訴|c
inconvenience|n.|不便|c
replacement|n.|替換品|c
warranty|n.|保固|c|guar
guarantee|n.|保證|c|guar
satisfaction|n.|滿意|c
assistance|n.|協助|c|help
patience|n.|耐心|c
subscription|n.|訂閱|c
membership|n.|會員資格|c
refund|n.|退款|c|repay
inquiry|n.|詢問|c
complain|v.|抱怨|c
apologize|v.|道歉|c
replace|v.|更換|c
assist|v.|協助|c|help
subscribe|v.|訂閱|c
inquire|v.|詢問|c
respond|v.|回應|c
defective|adj.|有瑕疵的|c|broken
damaged|adj.|損壞的|c|broken
satisfied|adj.|滿意的|c
courteous|adj.|有禮貌的|c
prompt|adj.|迅速的|c|fast
loyal|adj.|忠實的|c
promptly|adv.|迅速地|c|soon
itinerary|n.|行程表|t
reservation|n.|預訂|t|book2
accommodation|n.|住宿|t
departure|n.|出發|t
arrival|n.|抵達|t
destination|n.|目的地|t
luggage|n.|行李|t
customs|n.|海關|t
passport|n.|護照|t
fare|n.|票價、車資|t
delay|n.|延誤|t|delay
aisle|n.|走道|t
amenities|n.|便利設施|t
excursion|n.|短途旅行|t
attraction|n.|景點|t
transportation|n.|交通運輸|t
commuter|n.|通勤者|t
shuttle|n.|接駁車|t
platform|n.|月台|t
vehicle|n.|車輛|t
traffic|n.|交通（車流）|t
detour|n.|繞道|t
reserve|v.|預訂|t|book2
book|v.|預訂|t|book2
commute|v.|通勤|t
complimentary|adj.|免費贈送的|t
round-trip|adj.|來回的|t
manufacturer|n.|製造商|l
factory|n.|工廠|l|fac
plant|n.|工廠；植物|l|fac
equipment|n.|設備|l|equip
machinery|n.|機械|l|equip
maintenance|n.|維修保養|l
productivity|n.|生產力|l
efficiency|n.|效率|l
inspection|n.|檢查|l
shipment|n.|貨物；運送|l|ship
delivery|n.|遞送|l|ship
warehouse|n.|倉庫|l|store
storage|n.|儲存|l|store
inventory|n.|庫存|l
supplier|n.|供應商|l|vendor
vendor|n.|供應商、攤販|l|vendor
package|n.|包裹|l
freight|n.|貨運|l|ship
courier|n.|快遞員、快遞公司|l
safety|n.|安全|l
manufacture|v.|製造|l|make
assemble|v.|組裝|l|make
repair|v.|修理|l
operate|v.|操作；營運|l
inspect|v.|檢查|l
deliver|v.|遞送|l|ship
track|v.|追蹤|l
efficient|adj.|有效率的|l
hazardous|adj.|危險的|l
facility|n.|設施|r
renovation|n.|翻修|r
construction|n.|建造、施工|r
tenant|n.|房客|r
landlord|n.|房東|r
lease|n.|租約|r
rent|n.|租金|r
property|n.|房地產；財產|r
utilities|n.|水電瓦斯費|r
premises|n.|房屋及土地、場所|r
architect|n.|建築師|r
blueprint|n.|藍圖|r
expansion|n.|擴張|r
renovate|v.|翻修|r
relocate|v.|搬遷|r
expand|v.|擴大|r
install|v.|安裝|r
spacious|adj.|寬敞的|r
vacant|adj.|空著的|r
furnished|adj.|附家具的|r
software|n.|軟體|i
database|n.|資料庫|i
password|n.|密碼|i
access|n.|使用權、進入|i
malfunction|n.|故障|i
technician|n.|技術人員|i
backup|n.|備份|i
upgrade|v.|升級|i
download|v.|下載|i
troubleshoot|v.|排除故障|i
browse|v.|瀏覽|i
available|adj.|可取得的；有空的|g
mandatory|adj.|強制的|g|must
optional|adj.|可選擇的|g
temporary|adj.|暫時的|g|temp
permanent|adj.|永久的|g
tentative|adj.|暫定的|g|temp
preliminary|adj.|初步的|g
confidential|adj.|機密的|g
urgent|adj.|緊急的|g
substantial|adj.|大量的、可觀的|g|big
significant|adj.|顯著的、重要的|g|big
considerable|adj.|相當大的|g|big
sufficient|adj.|足夠的|g|enough
adequate|adj.|適當的、足夠的|g|enough
accurate|adj.|準確的|g|exact
precise|adj.|精確的|g|exact
reliable|adj.|可靠的|g
flexible|adj.|有彈性的|g
convenient|adj.|方便的|g
appropriate|adj.|適當的|g|enough
responsible|adj.|負責的|g
capable|adj.|有能力的|g|able
essential|adj.|必要的|g|must
previous|adj.|先前的|g
subsequent|adj.|隨後的|g
upcoming|adj.|即將到來的|g
current|adj.|目前的|g
recent|adj.|最近的|g
outstanding|adj.|傑出的；未付清的|g|great
exceptional|adj.|優秀的；例外的|g|great
remarkable|adj.|非凡的、顯著的|g|great
approximately|adv.|大約|g|about
nearly|adv.|幾乎|g|about
immediately|adv.|立即|g|soon
shortly|adv.|很快、不久|g|soon
currently|adv.|目前|g
recently|adv.|最近|g
frequently|adv.|經常|g
occasionally|adv.|偶爾|g
temporarily|adv.|暫時地|g
previously|adv.|先前|g
regularly|adv.|定期地|g
efficiently|adv.|有效率地|l
accordingly|adv.|相應地|g|so
consequently|adv.|因此|g|so
furthermore|adv.|此外|g
nevertheless|adv.|儘管如此|g
unfortunately|adv.|不幸地|g
separately|adv.|分開地|g
exclusively|adv.|專門地、獨家地|g
`;

// Part 5 句子填空：題目|A|B|C|D|正確答案(0-3)|解析
const PART5 = `
The new software allows employees to complete their reports more ___.|efficient|efficiency|efficiently|efficiencies|2|修飾動詞 complete 要用副詞 efficiently。
Ms. Tanaka was praised for her ___ to the project's success.|contribute|contributed|contributing|contribution|3|所有格 her 後面要接名詞 contribution（貢獻）。
All visitors must sign in at the front desk upon ___.|arrive|arrival|arrived|arriving|1|介系詞 upon 後面接名詞 arrival（抵達）。
The marketing team has developed an ___ strategy to attract younger customers.|innovate|innovation|innovative|innovatively|2|冠詞 an 和名詞 strategy 之間要用形容詞 innovative。
The manager spoke ___ about the company's plans for next year.|confident|confidence|confidently|confide|2|修飾動詞 spoke 要用副詞 confidently。
Please read the safety instructions ___ before operating the machine.|careful|carefully|care|caring|1|修飾動詞 read 要用副詞 carefully。
The hotel offers ___ rooms at reasonable prices.|comfort|comfortable|comfortably|comforting|1|修飾名詞 rooms 要用形容詞 comfortable。
Mr. Lee's ___ as head of sales will take effect on May 1.|appoint|appointed|appointment|appointing|2|所有格 Mr. Lee's 後面要接名詞 appointment（任命）。
The results of the survey were ___ better than expected.|significant|significance|signify|significantly|3|修飾比較級 better 要用副詞 significantly。
Applicants must demonstrate ___ in at least two languages.|fluent|fluency|fluently|most fluent|1|動詞 demonstrate 的受詞要用名詞 fluency（流利度）。
The CEO made a ___ decision to expand into Asian markets.|strategy|strategic|strategically|strategize|1|修飾名詞 decision 要用形容詞 strategic。
Due to ___ weather conditions, the outdoor event has been moved indoors.|severe|severity|severely|severed|0|修飾名詞片語 weather conditions 用形容詞 severe（惡劣的）。
Our representatives are trained to respond ___ to all inquiries.|prompt|promptly|promptness|prompted|1|修飾動詞 respond 用副詞 promptly。
The ___ of the new branch office is scheduled for next month.|open|opened|opening|opens|2|the 後面要接名詞，opening 在此是「開幕」。
Ms. Garcia is ___ for organizing the annual conference.|responsible|responsibility|responsibly|respond|0|be responsible for 表示「負責…」。
The company's profits have increased ___ over the past three years.|steady|steadily|steadiness|steadied|1|修飾動詞 increased 用副詞 steadily。
Employees who wish to take ___ leave must submit a request two weeks in advance.|extend|extended|extending|extension|1|extended leave 是「長假」，過去分詞當形容詞。
The instructions were written so ___ that everyone understood them.|clear|clearly|clarity|clarify|1|so + 副詞 + that；修飾 written 用副詞 clearly。
Ms. Patel has shown great ___ in handling difficult clients.|patient|patiently|patience|patients|2|great 修飾名詞 patience（耐心）；patients 是「病人」。
The building's ___ was delayed because of heavy rain.|construct|constructive|construction|constructed|2|所有格後接名詞 construction（施工）。
By the time the meeting started, Mr. Chen ___ the documents.|prepares|has prepared|had prepared|will prepare|2|在過去某個時間點之前已完成，用過去完成式 had prepared。
The company ___ its new product line next spring.|launched|has launched|will launch|launching|2|next spring 是未來時間，用 will launch。
Ms. Wong ___ for this firm since 2018.|works|worked|has worked|is working|2|since + 過去時間點，搭配現在完成式。
If the shipment arrives late, we ___ the client immediately.|notify|will notify|notified|would have notified|1|第一類條件句：if 子句用現在式，主要子句用 will + 原形。
The report must ___ by Friday afternoon.|submit|submitted|be submitted|submitting|2|報告是「被提交」，助動詞後用被動 be + p.p.。
The new policy ___ by the board last week.|approves|approved|was approved|has approved|2|政策是「被批准」，last week 用過去式被動 was approved。
Customers are advised ___ their receipts for possible returns.|keep|to keep|keeping|kept|1|advise sb to V，被動為 be advised to V。
Mr. Brown suggested ___ the meeting until next Tuesday.|postpone|to postpone|postponing|postponed|2|suggest 後面接動名詞 V-ing。
We look forward to ___ with you again.|work|working|worked|be working|1|look forward to 的 to 是介系詞，後接 V-ing。
The manager had the technician ___ the printer.|repair|repaired|repairing|to repair|0|使役動詞 have + 人 + 原形動詞。
The documents need to be ___ before the deadline.|sign|signing|signed|signs|2|to be 後接過去分詞表被動。
Neither the manager nor the employees ___ aware of the change.|was|were|is|has been|1|neither A nor B，動詞與較近的 B（employees，複數）一致。
Each of the applicants ___ required to submit two references.|are|is|were|have|1|each of + 複數名詞，主詞是 each，動詞用單數。
The number of visitors ___ increased dramatically this year.|has|have|are|were|0|the number of（…的數量）是單數主詞。
A number of employees ___ volunteered to help.|has|have|is|was|1|a number of（許多）+ 複數名詞，動詞用複數。
Ms. Kim is used to ___ long hours.|work|working|worked|works|1|be used to（習慣於）的 to 是介系詞，後接 V-ing。
The products ___ in this factory are exported to Europe.|make|making|made|makes|2|產品是「被製造的」，用過去分詞 made 修飾 products。
___ the report, Mr. Davis found several errors.|Review|Reviewed|Reviewing|To be reviewed|2|分詞構句，Mr. Davis 主動檢查，用 V-ing。
The new employees will be trained ___ the customer database.|use|to use|using|used|1|train sb to V，被動為 be trained to V。
Our office ___ closed during the holiday season.|will be|has|being|be|0|未來的狀態用 will be closed。
Mr. Ito asked his assistant ___ copies of the contract.|make|making|to make|made|2|ask sb to V（請某人做某事）。
The meeting room ___ cleaned every evening.|is|are|has|have|0|主詞 room 單數，每天被打掃，用現在式被動 is cleaned。
Sales ___ 15 percent since the campaign began.|rise|rose|have risen|are rising|2|since 子句搭配現在完成式 have risen。
The conference will be held ___ March 3 to March 5.|in|on|from|at|2|from A to B 表示「從…到…」。
Please submit your application ___ Friday.|by|until|since|within|0|by + 時間點表示「在…之前（截止）」。
The store is open ___ 9 a.m. and 6 p.m.|from|between|during|at|1|between A and B。
___ the meeting, please turn off your mobile phones.|While|During|Since|Among|1|during 是介系詞，後接名詞 the meeting；while 後接子句。
The package should arrive ___ three business days.|within|until|since|among|0|within + 一段時間表示「在…之內」。
Ms. Lopez has worked here ___ ten years.|since|for|during|at|1|for + 一段時間；since 後接時間點。
The office is located ___ the third floor.|in|at|on|by|2|在某樓層用 on。
Your order is ___ its way and should arrive tomorrow.|in|on|at|by|1|on its way 表示「在路上」。
The training session is mandatory ___ all new employees.|to|for|with|at|1|mandatory for sb 表示「對某人是強制的」。
___ the bad weather, the flight departed on time.|Although|Despite|Because|Even|1|despite 是介系詞，後接名詞片語；although 後接子句。
The project was completed ___ schedule.|ahead of|in front|before than|prior|0|ahead of schedule 表示「提前」。
Payment is due ___ receipt of the invoice.|upon|at|during|between|0|upon receipt 表示「一收到就…」。
The new model is superior ___ the old one in many ways.|than|to|from|over|1|superior to 表示「優於」，不用 than。
The museum is within walking distance ___ the hotel.|from|of|at|to|1|within walking distance of 表示「在…步行可到的距離內」。
Mr. Adams is in charge ___ the accounting department.|for|of|with|on|1|in charge of 表示「負責」。
The workshop focuses ___ improving communication skills.|at|in|on|for|2|focus on 表示「專注於」。
The company specializes ___ eco-friendly packaging.|on|at|in|with|2|specialize in 表示「專門從事」。
Please refer ___ the attached document for details.|to|at|for|on|0|refer to 表示「參考」。
All employees must comply ___ the new safety regulations.|to|with|for|by|1|comply with 表示「遵守」。
The meeting was postponed ___ further notice.|by|until|since|for|1|until further notice 表示「直到另行通知」。
The seminar is free ___ charge for members.|for|from|of|in|2|free of charge 表示「免費」。
We apologize ___ any inconvenience this may cause.|for|of|to|about|0|apologize for sth 表示「為…道歉」。
The hotel is conveniently located next ___ the train station.|by|to|at|with|1|next to 表示「在…旁邊」。
___ the shipment was delayed, the client received a discount.|Because|Despite|Due|Unless|0|空格後是完整子句，表原因用連接詞 because。
You will not receive a refund ___ you present the original receipt.|if|unless|because|although|1|unless 表示「除非」，符合句意。
___ she is new to the company, Ms. Park has already made valuable contributions.|Despite|Although|Because|However|1|空格後是子句，表讓步用連接詞 although。
The product is popular, ___ its price is relatively high.|even though|despite|in spite|however|0|後面是子句且表讓步，用 even though。
Please fill out the form ___ return it to the front desk.|or|and|but|so|1|兩個連續動作用 and 連接。
Mr. Hall will either attend the meeting ___ send a representative.|and|nor|or|but|2|either A or B。
The project was both challenging ___ rewarding.|or|and|but|nor|1|both A and B。
Sales were low last quarter; ___, the company remained profitable.|therefore|however|because|unless|1|前後語意相反，用轉折副詞 however。
The printer is out of order; ___, please use the one on the second floor.|therefore|although|despite|whereas|0|前因後果，用 therefore（因此）。
___ you need further assistance, please call our help desk.|Should|Would|Could|Might|0|Should you... 是省略 if 的倒裝條件句。
Not only did the team meet the deadline, ___ they also stayed under budget.|and|but|so|or|1|not only... but (also)...。
Ms. Ford will lead the session ___ Mr. Ray is on vacation.|while|during|throughout|among|0|空格後是子句，用連接詞 while（當…時）。
We chose this supplier ___ its products are reliable and affordable.|because|because of|due to|although|0|空格後是子句，用連接詞 because；because of / due to 後接名詞。
The candidate ___ résumé impressed us will be interviewed tomorrow.|who|whom|whose|which|2|空格後直接接名詞 résumé，用所有格關係代名詞 whose。
This is the hotel ___ we stayed last year.|which|where|what|who|1|先行詞是地點，且子句不缺受詞，用 where。
Employees ___ wish to attend the seminar should register online.|who|which|whose|whom|0|先行詞是人，在子句中當主詞，用 who。
The report, ___ was published last week, received positive reviews.|that|which|what|who|1|逗號後的非限定子句不能用 that，先行詞是物用 which。
Ms. Grant prepared the presentation by ___.|her|hers|herself|she|2|by oneself 表示「獨自」。
The managers praised the staff for ___ hard work.|they|their|them|theirs|1|名詞 hard work 前用所有格 their。
The new copier is faster than the one ___ we used before.|that|what|where|whose|0|先行詞 the one（物），子句缺受詞，用 that。
Mr. Lin and ___ will represent the company at the trade fair.|I|me|my|mine|0|句子主詞要用主格 I。
This year's sales were ___ than last year's.|high|higher|highest|highly|1|有 than，用比較級 higher。
This is the ___ product we have ever launched.|successful|more successful|most successful|successfully|2|the + 最高級，搭配 we have ever...。
The new model is twice as ___ as the previous one.|fast|faster|fastest|fastly|0|as + 原級 + as；倍數放在 as 前面。
The ___ you submit the form, the sooner you will receive a response.|early|earlier|earliest|earlily|1|the + 比較級..., the + 比較級...（越…就越…）。
Of the three proposals, Ms. Reed's was the ___ detailed.|more|most|much|many|1|三者以上比較用最高級 the most。
Our prices are lower than ___ of our competitors.|that|those|this|these|1|代替複數名詞 prices 用 those。
The training was ___ useful than we expected.|much|more|most|very|1|有 than，用比較級 more useful。
Please ___ the attached form and return it by Friday.|complete|compete|comply|compose|0|complete a form 表示「填寫表格」。
The company plans to ___ its operations to South America.|expand|explain|expect|expose|0|expand operations 表示「擴展業務」。
All employees are ___ to attend the safety training.|required|acquired|inquired|retired|0|be required to V 表示「被要求做…」。
The concert was ___ due to the singer's illness.|canceled|counted|contained|concerned|0|因為生病而「取消」。
Our new office has a ___ view of the harbor.|spectacular|speculative|spectator|specific|0|spectacular view 表示「壯觀的景色」。
The airline will ___ passengers for any lost luggage.|compensate|complicate|compete|compile|0|compensate sb for sth 表示「賠償」。
Ms. Ruiz was ___ to the position of regional manager.|promoted|provoked|prompted|protected|0|be promoted to 表示「被升為…」。
Please ___ from smoking inside the building.|refrain|remain|retain|restrain|0|refrain from V-ing 表示「克制、不要做」。
The company offers a ___ benefits package, including health insurance.|comprehensive|comprehensible|compressed|compulsive|0|comprehensive 表示「全面的」；comprehensible 是「可理解的」。
We are ___ to announce the opening of our new store.|pleased|pleasant|pleasure|pleasing|0|be pleased to V 表示「很高興…」。
The workshop will ___ participants with practical skills.|equip|equal|equate|erupt|0|equip sb with sth 表示「使具備」。
The invoice must be paid within 30 days of ___.|receipt|recipe|receiver|reception|0|within 30 days of receipt 表示「收到後 30 天內」。
The building is easily ___ by public transportation.|accessible|acceptable|accountable|accidental|0|accessible 表示「可到達的」。
The new product failed to ___ customer expectations.|meet|join|attend|gather|0|meet expectations 表示「達到期望」。
The store's ___ hours are from 10 a.m. to 9 p.m.|business|busy|busily|businesses|0|business hours 表示「營業時間」。
To ___ costs, the company switched to a cheaper supplier.|reduce|refuse|reveal|reform|0|reduce costs 表示「降低成本」。
The board will ___ the proposal at next week's meeting.|consider|consist|console|conserve|0|consider a proposal 表示「考慮提案」。
Please ___ your seat belt during takeoff and landing.|fasten|fashion|fetch|fold|0|fasten your seat belt 表示「繫好安全帶」。
The new regulations will take ___ next month.|effect|affect|effort|efficiency|0|take effect 表示「生效」。
Mr. Park has extensive ___ in international trade.|experience|experiment|expense|expression|0|extensive experience 表示「豐富的經驗」。
The museum's new exhibit has ___ thousands of visitors.|attracted|attacked|attached|attempted|0|attract visitors 表示「吸引遊客」。
Customers can ___ their orders online at any time.|track|trick|trap|train|0|track an order 表示「追蹤訂單」。
The manager ___ the team for its outstanding performance.|commended|commanded|commuted|commented|0|commend sb for sth 表示「讚揚」。
Due to high demand, the item is temporarily out of ___.|stock|store|storage|stack|0|out of stock 表示「缺貨」。
The CEO will deliver the ___ speech at the conference.|keynote|keyboard|keyhole|keystroke|0|keynote speech 表示「主題演講」。
Please keep the receipt as ___ of purchase.|proof|prove|proven|probe|0|proof of purchase 表示「購買證明」。
The new policy aims to ___ employee productivity.|boost|boast|boot|board|0|boost 表示「提升」；boast 是「誇耀」。
The hotel staff were very ___ and helpful.|courteous|courageous|curious|contagious|0|courteous 表示「有禮貌的」。
We need to ___ a meeting with the client to discuss the contract.|arrange|arrive|argue|arise|0|arrange a meeting 表示「安排會議」。
The factory has been ___ since 1985.|in operation|in operating|on operation|at operation|0|in operation 表示「運作中」。
The flight was delayed due to ___ weather.|inclement|incremental|incidental|inclined|0|inclement weather 表示「惡劣天氣」。
The sales figures ___ a sharp increase in demand.|indicate|indicator|indicative|indication|0|主詞 figures 後需要動詞 indicate（顯示）。
Please ___ the meeting room by 3 p.m. so that it can be cleaned.|vacate|vaccinate|validate|vary|0|vacate a room 表示「騰出房間」。
Our company is committed to ___ excellent customer service.|providing|provide|provided|provides|0|be committed to 的 to 是介系詞，後接 V-ing。
The parking lot is reserved ___ for employees.|exclusively|exclusive|exclusion|exclude|0|修飾 reserved 用副詞 exclusively（專門地）。
The proposal was rejected because it was not cost-___.|effective|affecting|effected|effectively|0|cost-effective 表示「划算的」。
Interested candidates should ___ a cover letter and résumé.|submit|subtract|subscribe|subside|0|submit 表示「提交」。
The company will ___ all travel expenses.|reimburse|reinforce|reiterate|reject|0|reimburse expenses 表示「核銷費用」。
The meeting has been ___ for next Monday.|rescheduled|reserved|resumed|resigned|0|rescheduled 表示「重新安排時間」。
Ms. Chang will ___ the department while Mr. Lee is away.|oversee|overlook|overhear|overtake|0|oversee 表示「監督、管理」；overlook 是「忽略；俯瞰」。
The new equipment is expected to ___ production by 20 percent.|increase|increasing|increased|increasingly|0|be expected to 後接原形動詞。
There is a ___ of qualified engineers in the region.|shortage|shortcut|shortly|shorten|0|a shortage of 表示「…的短缺」。
The seminar was ___ attended, with over 300 participants.|well|good|best|goodly|0|well attended 表示「出席踴躍」，修飾分詞用副詞 well。
We regret ___ you that the position has been filled.|to inform|informing|inform|informed|0|regret to V 表示「遺憾地（告知）」。
___ for the conference must be made by May 10.|Registrations|Register|Registered|Registering|0|句首需要名詞當主詞，且動詞 must be made 表被動。
Any questions ___ the new policy should be directed to the HR department.|regarding|regard|regarded|regards|0|regarding 是介系詞，表示「關於」。
The company ___ a record profit last year.|reported|repeated|replied|repaired|0|report a profit 表示「公布獲利」。
All new hires must complete a three-month ___ period.|probation|probability|problem|procession|0|probation period 表示「試用期」。
The renovation project is ___ to be completed by December.|expected|expecting|expectation|expect|0|be expected to V 表示「預計…」。
`;

// 搭配詞：句子|正確|干擾1|干擾2|干擾3|中文意思
const COLLOC = `
We worked late to ___ the deadline.|meet|make|do|take|趕上截止期限
I'd like to ___ a reservation for two people.|make|do|take|meet|預訂
The board will ___ a decision next week.|make|do|keep|put|做出決定
Please ___ an appointment with the dentist.|make|do|put|raise|預約
The customer decided to ___ a complaint.|file|do|take|hold|提出投訴
Could someone ___ notes during the meeting?|take|do|get|put|做筆記
The committee will ___ a meeting on Monday.|hold|do|make|put|舉行會議
Ms. Kim will ___ a presentation on the new product.|give|take|say|tell|做簡報
Please ___ attention to the safety instructions.|pay|take|make|keep|注意
I'll ___ your call as soon as I get back.|return|repeat|retire|remain|回電
The two companies finally ___ an agreement.|reached|arrived|came|went|達成協議
We will ___ every effort to fix the problem.|make|do|take|bring|盡一切努力
The store started to ___ a profit in its second year.|make|do|take|give|獲利
The manager will ___ responsibility for the mistake.|take|make|do|get|承擔責任
Investors sometimes have to ___ a risk.|take|make|do|give|冒險
The ceremony will ___ place in the main hall.|take|make|do|have|舉行
Customers can ___ advantage of the holiday sale.|take|make|do|get|利用
You can ___ an order by phone or online.|place|put|set|do|下訂單
Both parties will ___ the contract tomorrow.|sign|design|assign|resign|簽合約
The new service did not ___ our expectations.|meet|arrive|attend|join|達到期望
Mr. Ross is in ___ of the marketing team.|charge|change|chance|charm|負責
The train arrived right on ___.|time|hour|clock|minute|準時
Parking is free of ___ on weekends.|charge|change|cost|price|免費
The popular model is out of ___ right now.|stock|store|stack|storage|缺貨
Please book your tickets in ___.|advance|front|before|ahead|事先
I am writing on ___ of my manager.|behalf|half|before|belong|代表
Please keep your contact information up to ___.|date|day|data|dated|最新的
The factory operates in ___ with safety laws.|compliance|complaint|complement|competition|遵守
The museum will host a ___ of lectures this fall.|series|serious|serial|service|一系列
The plan is cheap. On the other ___, it takes more time.|hand|side|way|part|另一方面
The plane will take ___ in ten minutes.|off|of|up|on|起飛
Please fill ___ this form and sign at the bottom.|out|of|off|at|填寫
We look ___ to hearing from you.|forward|toward|after|ahead|期待
The order comes to $500 in ___.|total|all|top|turn|總共
The new library is still under ___.|construction|constriction|consumption|consultation|施工中
Ms. Bell will go on a business ___ to Tokyo.|trip|travel|tour|voyage|出差
Please ___ a seat; the doctor will see you soon.|take|do|make|put|請坐
Let's keep in ___ after the conference.|touch|contact|tough|tone|保持聯絡
Please ___ your seat belt.|fasten|fast|fashion|fetch|繫好安全帶
Our team exceeded its sales ___ this quarter.|target|tag|tank|tablet|業績目標
Please hold the ___; I'll transfer your call.|line|lane|lime|link|請稍候（電話）
We have a job ___ for an accountant.|opening|opener|open|opened|職缺
Our business ___ are 9 a.m. to 5 p.m.|hours|times|clocks|days|營業時間
Please contact customer ___ if you have any problems.|service|servant|serving|server|客服
The company publishes an annual ___ every March.|report|repeat|reply|resort|年度報告
She works in the real ___ industry.|estate|state|status|statue|房地產
The board of ___ approved the budget.|directors|directions|directives|directory|董事會
Please check the table of ___ on page 2.|contents|contests|contexts|contacts|目錄
My former boss wrote a letter of ___ for me.|recommendation|recommend|recommended|recommender|推薦信
Please read our return ___ before buying.|policy|politics|police|polish|退貨政策
Show your boarding ___ at the gate.|pass|past|path|pack|登機證
Many companies will exhibit at the trade ___.|fair|fare|far|fear|商展
The CEO answered questions at the press ___.|conference|confidence|consequence|convenience|記者會
Check the expiration ___ before using the coupon.|date|data|day|dare|到期日
These laptops are within our price ___.|range|rank|rage|ring|價格範圍
Tenants must pay a security ___ before moving in.|deposit|depot|deposition|depart|押金
Traffic is heavy during rush ___.|hour|our|hire|horror|尖峰時段
`;

// ---------- 產生題目 ----------
function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffled(arr, r) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// 把正確答案放到隨機位置（就算關掉「選項隨機排列」，答案也不會一直是 A）
function placeAnswer(correct, wrongs, seed) {
  const r = rng(seed); const opts = shuffled([correct, ...wrongs], r);
  return { opts, ans: [opts.indexOf(correct)] };
}
const rows = s => s.trim().split('\n').map(l => l.trim()).filter(Boolean).map(l => l.split('|'));

export function vocabList() {
  return rows(VOCAB).map(([en, pos, zh, cat, syn]) => ({ en, pos, zh, cat, syn: syn || null }));
}
function distractors(w, list, key, r) {
  const ok = x => x !== w && x.pos === w.pos && x[key] !== w[key] && !(w.syn && x.syn === w.syn);
  const far = shuffled(list.filter(x => ok(x) && x.cat !== w.cat), r);
  const near = shuffled(list.filter(x => ok(x) && x.cat === w.cat), r);
  const picked = [];
  for (const x of [...far, ...near]) { if (picked.length >= 3) break; if (!picked.some(p => p[key] === x[key])) picked.push(x); }
  return picked;
}
function hint(en) { return en.replace(/[A-Za-z]/g, (c, i) => (i === 0 || en[i - 1] === ' ' || en[i - 1] === '-') ? c : '_'); }

export const PACKS = [
  {
    id: 'toeic_en2zh', name: '多益單字：英翻中', icon: 'book-open',
    desc: '看英文單字選出正確的中文意思，涵蓋辦公、人事、財務、行銷、客服、旅遊、物流、設施等職場主題。',
    build() {
      const list = vocabList();
      return list.map(w => {
        const r = rng(hash('e' + w.en));
        const { opts, ans } = placeAnswer(w.zh, distractors(w, list, 'zh', r).map(x => x.zh), hash('E' + w.en));
        return { id: 'tz_' + w.en, type: 'single', q: `${w.en}（${w.pos}）的意思是？`, opts, ans, exp: `${w.en}（${w.pos}）${w.zh}` };
      });
    },
  },
  {
    id: 'toeic_zh2en', name: '多益單字：中翻英', icon: 'globe',
    desc: '看中文意思選出正確的英文單字，干擾選項會挑同詞性、不同意思的字。',
    build() {
      const list = vocabList();
      return list.map(w => {
        const r = rng(hash('z' + w.en));
        const { opts, ans } = placeAnswer(w.en, distractors(w, list, 'en', r).map(x => x.en), hash('Z' + w.en));
        return { id: 'te_' + w.en, type: 'single', q: `「${w.zh}」（${w.pos}）的英文是？`, opts, ans, exp: `${w.zh} = ${w.en}（${w.pos}）` };
      });
    },
  },
  {
    id: 'toeic_spell', name: '多益單字：拼寫練習', icon: 'pen-line',
    desc: '看中文和字首提示，自己拼出英文單字（填空題，不分大小寫）。',
    build() {
      return vocabList().map(w => ({
        id: 'ts_' + w.en, type: 'fill',
        q: `請拼出「${w.zh}」（${w.pos}）的英文\n提示：${hint(w.en)}（${w.en.replace(/[^A-Za-z]/g, '').length} 個字母）`,
        ans: [w.en, ...(w.en === 'resume' ? ['résumé'] : [])], exp: `${w.en}（${w.pos}）${w.zh}`,
      }));
    },
  },
  {
    id: 'toeic_part5', name: '多益文法：Part 5 句子填空', icon: 'square-pen',
    desc: '仿照 Part 5 題型的原創句子：詞性、時態、主動被動、主詞動詞一致、介系詞、連接詞、關係代名詞、比較級、單字辨析。每題附解析。',
    build() {
      return rows(PART5).map((f, i) => {
        const [q, a, b, c, d, k, exp] = f;
        const four = [a, b, c, d], correct = four[+k];
        const { opts, ans } = placeAnswer(correct, four.filter((_, j) => j !== +k), hash('P' + q));
        return { id: 'tp_' + (i + 1), type: 'single', q, opts, ans, exp };
      });
    },
  },
  {
    id: 'toeic_colloc', name: '多益搭配詞與慣用語', icon: 'link',
    desc: '職場常見的動詞搭配、介系詞片語和複合名詞，例如 meet the deadline、out of stock、boarding pass。',
    build() {
      return rows(COLLOC).map((f, i) => {
        const [q, correct, d1, d2, d3, zh] = f;
        const { opts, ans } = placeAnswer(correct, [d1, d2, d3], hash('C' + q));
        return { id: 'tc_' + (i + 1), type: 'single', q, opts, ans, exp: `${q.replace('___', correct)}（${zh}）` };
      });
    },
  },
];
