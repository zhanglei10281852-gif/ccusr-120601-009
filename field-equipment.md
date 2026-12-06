# 本地门厅机械互锁

node hall-interlock.mjs A8 0 独立开启 A8 门厅。A3、A6、B-corner-3 和 B4 同样可单独启动。GET /door 查前室实际情况。POST /turnover 要当地启动代 local_boot，让机械门闭锁并换代。POST /open 带当前 boot、同一次 stop、实测 sill_mm（门槛差毫米）、paired-contact 的 sensor、实际 platform 状态（latched 或 unlatched），设备只核自己的实地开门条件。

POST /roll-through 报 local_boot、stop、实物 tag、kg 和当地 mount（checked-area 或 equipment-area）。如果开门缺同次实际回读或仍被闭锁，台柜拒收；已移入属于当地实物，换门代不撤销。当班旧纸条和交班的实际票资格由调度根据各自的承托台、重心和未办承诺算，门柜自身无法替业务做计划。local-second-site.json 保存另一次停靠的几个真实当地接点和第一次过门来件。
