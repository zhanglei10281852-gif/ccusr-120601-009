# 合用货梯与楼层移交调度

层控器和前室实体柜单独保有位置和实际到货。两个控制器用本地代次各自确认，保持现场安全模拟闭合。

现场输入在 fixtures 下。work-period.json 包含交班起始状态、体验窗及此时同场物理数据，field-records.ndjson 每行为一份独立现场来件。floor.bin 的小端记录依次为 控制台 (u16), 启动 (u16), 本地毫秒 (u32), 平层量 (i16), 左称公斤 (i16), 右称公斤 (i16), 门旗 (u8)，前 15 字节数据，尾部有四字节小端 CRC32 IEEE。给定同一共同时标的开始和实际接合，只有各自观察到的操作进入本机留存。

Node.js 22 或更高版本，无需第三方包。npm test 只跑设备和既有消费端。设备入口各自启动，分别用 node field-panel.mjs old-car 0 和 node field-panel.mjs platform 0，读取真实本地端口。独立接头、当前物理位和动作参数见 panel-map.json。

终端接收端独立启动，可分别用 node local-intake.mjs lobby-A 0 路径 和 node local-intake.mjs lobby-B 0 另一路径。路径为本地日志位置，各自可单独恢复。对应口的消息结构见 desk-map.json。
