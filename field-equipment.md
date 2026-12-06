# 本地门厅机械互锁

node hall-interlock.mjs A8 0 独立开启 A8 门厅。A3、A6、B-corner-3 和 B4 同样可单独启动。GET /door 查前室实际情况。POST /turnover 要当地启动代 local_boot，让机械门闭锁并换代。POST /open 带当前 boot、同一次 stop、实测 sill_mm（门槛差毫米）、paired-contact 的 sensor、实际 platform 状态（latched 或 unlatched），设备只核自己的实地开门条件。

POST /roll-through 报 local_boot、stop、实物 tag、kg 和当地 mount（checked-area 或 equipment-area）。如果开门缺同次实际回读或仍被闭锁，台柜拒收；已移入属于当地实物，换门代不撤销。当班旧纸条和交班的实际票资格由调度根据各自的承托台、重心和未办承诺算，门柜自身无法替业务做计划。local-second-site.json 保存另一次停靠的几个真实当地接点和第一次过门来件。


node lobby-scan.mjs lobby 0 与另一端 car 是各自的 UDP 测距读头。14字节小端请求为0x3523、动作 u8（3表示机身复位然后采样，其它普通采样）、保留、现场停车号 u16、实际台面平移 mm i16、左和右承点整数 kg u16、保留 u16。44字节回包从0x2335起，帘侧和启动代各u8，停车号、实际平移、本机毫秒、左右承点，随后6组两坐标 i16 和 CRC32 IEEE。两读头的零点和扫描方向不共用，必须经实际双地标和此前稳定承重核实可展开的走廊。门厅实际领用不由测距端替报。

以 node hall-interlock.mjs A8 0 当地盘 跑可单独重开的门柜，已实际过门的物件留在关门重启后的原位置。POST /roll-out 带同一 stop，此次 local_boot、实体 tag、sensor=hall-cleared，真正开门且原件仍在附近才会产生离开当地的位置读回。急停后仍用同一旧纸票办理首次实退，资格不能由门柜模拟器根据路线推算。

旧纸条台采用 node door-slip.mjs fixtures/legacy-slips.bin 3 8124 读取。28字节大端，魔数0xe277后是站号/状态各u8，实体手推票 u32、厅区号/停靠/皮重/左右承载各u16、平层差毫米 i16、时间 u32，末尾 CRC32 IEEE。回执只提供该台真的采用记录，能只覆盖隔断侧，不提供其他厅在新图版的合法物态。异地采用或退回之后新的实收由门柜本人读出。

node bridge-safety.mjs hall-A 0 和 hall-B 各有三承点实际读回。TCP 请求18字节小端，0x73c0、动作u8（1测、2支脚机械合上、3复位）、接点旗u8（11为真正机械合上）、事务u16、三支点整数公斤u16、坡度千分位和加速度十分之一厘米每平方秒 i16、真实支脚地标u16。返包28字节，0xc073、厅/机械状态u8、启动代和事务u16、本地毫秒u32、三支点整数公斤u16、坡度/加速度i16、实地标u16、CRC32 IEEE（前24字节）。复位后第三支未合只读0，短时侧振的附近占用须结合门柜真实收件判断。

实物前室 node cargo-local.mjs A8 0 当地盘 或 B4 独立运行。GET /carrier 查该台实际持有，POST 带 boot、tag、code、event，receive 需 bay 与独立 witness=floor-contact，moved 需同一实物的 cargo-left，handoff 需原件已移动且 recipient-in。前室实际取件与桥上实过是两份证据。站点新旧采用与当前角界共用时钟的现场记录见 cargo-next-shift.json。

cargo-next-shift.json 的测距地标给两处坐标系对应，支承点承载为竖向载荷。现场规范以重心动力偏移后的投影仍在有效接点凸包内并保规定边缘余量作为承托界；没有三点有效支撑时只可按文件给的回撤直段。7122 后可重新办实际进厅的下一件，接收前须另见本次闭锁读回，不能从前一件转过来的读数证明。旧站3的 8124 始终是 A8 的旧纸条。
