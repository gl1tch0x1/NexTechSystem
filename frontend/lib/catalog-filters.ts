export type CatalogFilterGroupId =
  | 'availability'
  | 'condition'
  | 'brandTier'
  | 'ram'
  | 'storage'
  | 'storageType'
  | 'processorBrand'
  | 'processorFamily'
  | 'processorGeneration'
  | 'processorCores'
  | 'graphicsType'
  | 'graphicsBrand'
  | 'graphicsModel'
  | 'screenSize'
  | 'displayResolution'
  | 'displayType'
  | 'refreshRate'
  | 'touchscreen'
  | 'operatingSystem'
  | 'keyboard'
  | 'backlitKeyboard'
  | 'fingerprint'
  | 'connectivity'
  | 'ports'
  | 'wireless'
  | 'battery'
  | 'weight'
  | 'color'
  | 'material'
  | 'warranty'
  | 'formFactor'
  | 'usage'
  | 'memoryType'
  | 'storageInterface'
  | 'camera'
  | 'audio'
  | 'security'
  | 'networking'
  | 'monitorFeature'
  | 'cooling'
  | 'power'
  | 'memorySpeed'
  | 'graphicsMemory'
  | 'aspectRatio'
  | 'brightness'
  | 'storageBrand'
  | 'ramSlots'
  | 'maxRam'
  | 'opticalDrive'
  | 'networkSpeed'
  | 'releaseYear'
  | 'priceBand'
  | 'cpuModelLine'
  | 'screenFeature'
  | 'keyboardLayout'
  | 'connectivityExtra'
  | 'deviceCategory'
  | 'brandSeries'
  | 'graphicsSeries'
  | 'displaySizeDetailed'
  | 'storageCapacityDetailed'
  | 'ramCapacityDetailed'
  | 'osEdition'
  | 'portsDetailed'
  | 'connectivityStandard'
  | 'chassisColor'
  | 'warrantyDetail';

export interface CatalogFilterOption { value: string; label: string; keywords?: string[]; }
export interface CatalogFilterGroup { id: CatalogFilterGroupId; label: string; param: string; type: 'multi'; options: CatalogFilterOption[]; }
const opt = (label: string, value = label, keywords: string[] = []): CatalogFilterOption => ({ label, value, keywords });

export const CATALOG_FILTER_GROUPS: CatalogFilterGroup[] = [
  { id: 'availability', label: 'Availability', param: 'availability', type: 'multi', options: [
    opt('In Stock','in_stock',['in stock','available']), opt('Out of Stock','out_of_stock',['out of stock']), opt('Low Stock (1-5)','low_stock',['low stock']),
    opt('Backorder Available','backorder',['backorder']), opt('New Arrivals','new_arrival',['new arrival']), opt('Featured','featured',['featured']), opt('On Sale','on_sale',['sale','discount']),
  ]},
  { id: 'condition', label: 'Condition', param: 'condition', type: 'multi', options: [
    opt('Brand New (Factory Sealed)','brand_new',['brand new','factory sealed','new']), opt('New Open Box','open_box',['open box']), opt('Refurbished','refurbished',['refurbished']),
    opt('Used - Like New','used_like_new',['used like new']), opt('Used - Good','used_good',['used good']), opt('Used - Fair','used_fair',['used fair']),
    opt('Manufacturer Recertified','recertified',['recertified']), opt('Damaged Box','damaged_box',['damaged box']),
  ]},
  { id: 'brandTier', label: 'Brand / Manufacturer', param: 'brandTier', type: 'multi', options: [
    opt('Acer'),opt('ASUS'),opt('Dell'),opt('HP'),opt('Lenovo'),opt('MSI'),opt('Apple'),opt('Microsoft'),opt('Samsung'),opt('LG'),opt('Gigabyte'),opt('Razer'),opt('Alienware'),
    opt('Huawei'),opt('Toshiba'),opt('Fujitsu'),opt('Sony'),opt('Intel'),opt('AMD'),opt('NVIDIA'),opt('Cisco'),opt('Ubiquiti'),opt('HPE'),opt('Aruba'),opt('TP-Link'),opt('D-Link'),
    opt('Seagate'),opt('Western Digital'),opt('Crucial'),opt('Kingston'),opt('Corsair'),opt('ADATA'),opt('Transcend'),opt('Logitech'),opt('Canon'),opt('Epson'),opt('Brother'),opt('Synology'),
  ]},
  { id: 'ram', label: 'RAM / Memory Capacity', param: 'ram', type: 'multi', options: [
    opt('2 GB','2gb',['2gb','2 gb']),opt('4 GB','4gb',['4gb','4 gb']),opt('6 GB','6gb',['6gb','6 gb']),opt('8 GB','8gb',['8gb','8 gb']),opt('12 GB','12gb',['12gb','12 gb']),
    opt('16 GB','16gb',['16gb','16 gb']),opt('20 GB','20gb',['20gb','20 gb']),opt('24 GB','24gb',['24gb','24 gb']),opt('32 GB','32gb',['32gb','32 gb']),opt('36 GB','36gb',['36gb','36 gb']),
    opt('40 GB','40gb',['40gb','40 gb']),opt('48 GB','48gb',['48gb','48 gb']),opt('64 GB','64gb',['64gb','64 gb']),opt('96 GB','96gb',['96gb','96 gb']),opt('128 GB','128gb',['128gb','128 gb']),
    opt('Expandable RAM','expandable_ram',['expandable','upgradeable']),opt('Soldered RAM','soldered_ram',['soldered']),
  ]},
  { id: 'memoryType', label: 'Memory Type', param: 'memoryType', type: 'multi', options: [
    opt('DDR3','ddr3',['ddr3']),opt('DDR4','ddr4',['ddr4']),opt('DDR5','ddr5',['ddr5']),opt('LPDDR4','lpddr4',['lpddr4']),opt('LPDDR4X','lpddr4x',['lpddr4x']),opt('LPDDR5','lpddr5',['lpddr5']),
    opt('LPDDR5X','lpddr5x',['lpddr5x']),opt('Unified Memory','unified_memory',['unified memory']),opt('ECC Memory','ecc',['ecc']),opt('Non-ECC Memory','non_ecc',['non-ecc']),opt('SODIMM','sodimm',['sodimm']),opt('DIMM','dimm',['dimm']),
  ]},
  { id: 'storage', label: 'Storage Capacity', param: 'storage', type: 'multi', options: [
    opt('64 GB','64gb',['64gb']),opt('128 GB','128gb',['128gb']),opt('256 GB','256gb',['256gb']),opt('512 GB','512gb',['512gb']),opt('1 TB','1tb',['1tb','1 tb','1024gb']),opt('2 TB','2tb',['2tb','2 tb']),
    opt('4 TB','4tb',['4tb','4 tb']),opt('6 TB','6tb',['6tb']),opt('8 TB','8tb',['8tb']),opt('10 TB+','10tb_plus',['10tb','12tb','16tb']),opt('Dual Storage','dual_storage',['dual storage','hdd+ssd']),opt('Expandable Storage','expandable_storage',['expandable storage','upgradeable storage']),
  ]},
  { id: 'storageType', label: 'Storage Type', param: 'storageType', type: 'multi', options: [
    opt('SSD','ssd',['ssd']),opt('NVMe SSD','nvme',['nvme']),opt('M.2 SSD','m2',['m.2','m2']),opt('PCIe Gen3 SSD','pcie_gen3',['gen3','pcie 3']),opt('PCIe Gen4 SSD','pcie_gen4',['gen4','pcie 4']),
    opt('PCIe Gen5 SSD','pcie_gen5',['gen5','pcie 5']),opt('SATA SSD','sata_ssd',['sata ssd']),opt('HDD','hdd',['hdd','hard drive']),opt('SSHD','sshd',['sshd']),opt('eMMC','emmc',['emmc']),opt('UFS','ufs',['ufs']),opt('External Storage','external_storage',['external']),
  ]},
  { id: 'storageInterface', label: 'Storage Interface / Form Factor', param: 'storageInterface', type: 'multi', options: [
    opt('M.2 2280','m2_2280',['2280']),opt('M.2 2242','m2_2242',['2242']),opt('2.5-inch','2_5_inch',['2.5','2.5-inch']),opt('3.5-inch','3_5_inch',['3.5','3.5-inch']),opt('SATA III','sata_iii',['sata iii','sata 3']),opt('PCIe','pcie',['pcie']),opt('USB-C External','usb_c_external',['usb-c external']),opt('USB 3.0 External','usb3_external',['usb 3.0 external']),
  ]},
  { id: 'processorBrand', label: 'Processor Brand', param: 'cpuBrand', type: 'multi', options: [
    opt('Intel','intel',['intel']),opt('AMD','amd',['amd','ryzen']),opt('Apple','apple',['apple','m1','m2','m3','m4']),opt('Qualcomm','qualcomm',['snapdragon','qualcomm']),opt('MediaTek','mediatek',['mediatek']),
  ]},
  { id: 'processorFamily', label: 'Processor Family', param: 'cpuFamily', type: 'multi', options: [
    opt('Intel Core i3','core_i3',['core i3','i3-']),opt('Intel Core i5','core_i5',['core i5','i5-']),opt('Intel Core i7','core_i7',['core i7','i7-']),opt('Intel Core i9','core_i9',['core i9','i9-']),
    opt('Intel Core Ultra 5','ultra_5',['ultra 5']),opt('Intel Core Ultra 7','ultra_7',['ultra 7']),opt('Intel Core Ultra 9','ultra_9',['ultra 9']),opt('Intel Pentium','pentium',['pentium']),opt('Intel Celeron','celeron',['celeron']),
    opt('Intel Xeon','xeon',['xeon']),opt('AMD Ryzen 3','ryzen_3',['ryzen 3']),opt('AMD Ryzen 5','ryzen_5',['ryzen 5']),opt('AMD Ryzen 7','ryzen_7',['ryzen 7']),opt('AMD Ryzen 9','ryzen_9',['ryzen 9']),
    opt('AMD Athlon','athlon',['athlon']),opt('Apple M1','m1',['m1']),opt('Apple M2','m2',['m2']),opt('Apple M3','m3',['m3']),opt('Apple M4','m4',['m4']),
  ]},
  { id: 'processorGeneration', label: 'Processor Generation', param: 'cpuGen', type: 'multi', options: [
    opt('Intel 14th Gen','intel_14',['14th gen','14th']),opt('Intel 13th Gen','intel_13',['13th gen','13th']),opt('Intel 12th Gen','intel_12',['12th gen','12th']),opt('Intel 11th Gen','intel_11',['11th gen','11th']),
    opt('Intel 10th Gen','intel_10',['10th gen','10th']),opt('Intel 8th Gen','intel_8',['8th gen','8th']),opt('AMD 9000 Series','amd_9000',['9000 series']),opt('AMD 8000 Series','amd_8000',['8000 series']),
    opt('AMD 7000 Series','amd_7000',['7000 series']),opt('AMD 6000 Series','amd_6000',['6000 series']),opt('AMD 5000 Series','amd_5000',['5000 series']),opt('AMD 4000 Series','amd_4000',['4000 series']),
  ]},
  { id: 'processorCores', label: 'CPU Cores', param: 'cpuCores', type: 'multi', options: [
    opt('2 Cores','2',['2 cores','dual core']),opt('4 Cores','4',['4 cores','quad core']),opt('6 Cores','6',['6 cores']),opt('8 Cores','8',['8 cores']),opt('10 Cores','10',['10 cores']),
    opt('12 Cores','12',['12 cores']),opt('14 Cores','14',['14 cores']),opt('16 Cores','16',['16 cores']),opt('20+ Cores','20plus',['20 cores','24 cores','32 cores']),
  ]},
  { id: 'graphicsType', label: 'Graphics Type', param: 'gpuType', type: 'multi', options: [
    opt('Integrated Graphics','integrated',['integrated','intel uhd','intel iris','radeon graphics']),opt('Dedicated Graphics','dedicated',['dedicated','nvidia','rtx','gtx','radeon rx']),
    opt('Workstation Graphics','workstation_gpu',['quadro','rtx ada','pro graphics']),opt('AI / NPU','ai_npu',['npu','ai engine']),
  ]},
  { id: 'graphicsBrand', label: 'Graphics Brand', param: 'gpuBrand', type: 'multi', options: [
    opt('NVIDIA','nvidia',['nvidia','geforce','rtx','gtx']),opt('AMD Radeon','amd_radeon',['radeon','amd']),opt('Intel Arc / Iris / UHD','intel_graphics',['intel arc','iris','uhd']),opt('Apple GPU','apple_gpu',['apple gpu']),
  ]},
  { id: 'graphicsModel', label: 'Graphics Model', param: 'gpuModel', type: 'multi', options: [
    opt('NVIDIA RTX 5090','rtx_5090',['rtx 5090']),opt('NVIDIA RTX 5080','rtx_5080',['rtx 5080']),opt('NVIDIA RTX 5070','rtx_5070',['rtx 5070']),opt('NVIDIA RTX 4090','rtx_4090',['rtx 4090']),
    opt('NVIDIA RTX 4080','rtx_4080',['rtx 4080']),opt('NVIDIA RTX 4070','rtx_4070',['rtx 4070']),opt('NVIDIA RTX 4060','rtx_4060',['rtx 4060']),opt('NVIDIA RTX 4050','rtx_4050',['rtx 4050']),
    opt('NVIDIA RTX 3050','rtx_3050',['rtx 3050']),opt('NVIDIA RTX 2050','rtx_2050',['rtx 2050']),opt('NVIDIA GTX 1650','gtx_1650',['gtx 1650']),opt('NVIDIA MX Series','mx_series',['mx550','mx450','mx']),
    opt('Intel Iris Xe','iris_xe',['iris xe']),opt('Intel UHD','intel_uhd',['uhd']),opt('Intel Arc','intel_arc',['arc']),opt('AMD Radeon RX','radeon_rx',['radeon rx']),
    opt('AMD Radeon 780M/760M','radeon_700m',['780m','760m']),opt('AMD Radeon 680M/660M','radeon_600m',['680m','660m']),
  ]},
  { id: 'screenSize', label: 'Screen Size', param: 'screenSize', type: 'multi', options: [
    opt('11 inch & below','11',['11.6','11"','11 inch','10.1']),opt('12 - 12.9 inch','12',['12.4','12.5','12.9','12"']),opt('13 - 13.9 inch','13',['13.3','13.4','13.5','13.6','13"']),
    opt('14 - 14.9 inch','14',['14.0','14.1','14.2','14.5','14"']),opt('15 - 15.9 inch','15',['15.6','15.3','15.0','15"']),opt('16 - 16.9 inch','16',['16.0','16.1','16.2','16"']),
    opt('17 - 17.9 inch','17',['17.3','17.0','17"']),opt('18 inch & above','18',['18','18"']),opt('21 - 22 inch (Monitor)','21_22',['21.5','22"']),opt('24 inch (Monitor)','24',['24"','24 inch']),
    opt('27 inch (Monitor)','27',['27"','27 inch']),opt('32 inch+ (Monitor)','32_plus',['32"','34"','49"']),
  ]},
  { id: 'displayResolution', label: 'Display Resolution', param: 'resolution', type: 'multi', options: [
    opt('HD (1366x768)','hd',['1366x768','hd']),opt('HD+ (1600x900)','hd_plus',['1600x900']),opt('FHD (1920x1080)','fhd',['1920x1080','fhd','full hd']),opt('FHD+ (1920x1200)','fhd_plus',['1920x1200','wuxga']),
    opt('QHD (2560x1440)','qhd',['2560x1440','qhd','2k']),opt('QHD+ (2560x1600)','qhd_plus',['2560x1600']),opt('3K (2880x1800)','3k',['2880x1800','3k']),opt('4K UHD (3840x2160)','4k',['3840x2160','4k','uhd']),
    opt('OLED Display','oled',['oled']),opt('Retina / Liquid Retina','retina',['retina']),opt('WQXGA','wqxga',['wqxga']),opt('WUXGA','wuxga',['wuxga']),
  ]},
  { id: 'displayType', label: 'Panel / Display Type', param: 'panelType', type: 'multi', options: [
    opt('IPS','ips',['ips']),opt('OLED','oled_panel',['oled']),opt('AMOLED','amoled',['amoled']),opt('Mini-LED','mini_led',['mini-led','miniled']),opt('VA','va',['va panel']),opt('TN','tn',['tn panel']),
    opt('IPS-Level','ips_level',['ips-level']),opt('Anti-Glare','anti_glare',['anti-glare','anti glare']),opt('Matte','matte',['matte']),opt('Glossy','glossy',['glossy']),
  ]},
  { id: 'refreshRate', label: 'Refresh Rate', param: 'refreshRate', type: 'multi', options: [
    opt('60Hz','60',['60hz']),opt('75Hz','75',['75hz']),opt('90Hz','90',['90hz']),opt('100Hz','100',['100hz']),opt('120Hz','120',['120hz']),opt('144Hz','144',['144hz']),opt('165Hz','165',['165hz']),opt('240Hz','240',['240hz']),opt('300Hz+','300_plus',['300hz','360hz']),
  ]},
  { id: 'touchscreen', label: 'Touch / Input', param: 'touch', type: 'multi', options: [
    opt('Touchscreen','touchscreen',['touchscreen','touch']),opt('Non-Touch','non_touch',['non-touch']),opt('2-in-1 Convertible','convertible',['2-in-1','convertible','x360']),opt('Detachable','detachable',['detachable']),opt('Stylus / Pen Support','stylus',['stylus','pen']),
  ]},
  { id: 'operatingSystem', label: 'Operating System', param: 'os', type: 'multi', options: [
    opt('Windows 11 Home','win11_home',['windows 11 home']),opt('Windows 11 Pro','win11_pro',['windows 11 pro']),opt('Windows 11','win11',['windows 11']),opt('Windows 10','win10',['windows 10']),
    opt('macOS','macos',['macos','mac os']),opt('ChromeOS','chromeos',['chromeos','chrome os']),opt('Linux / Ubuntu','linux',['linux','ubuntu','freedos']),opt('DOS / No OS','dos',['dos','no os','without os']),opt('Android','android',['android']),
  ]},
  { id: 'keyboard', label: 'Keyboard / Language', param: 'keyboard', type: 'multi', options: [
    opt('English Keyboard','english',['english']),opt('Arabic / English Keyboard','arabic_english',['arabic']),opt('Backlit Keyboard','backlit',['backlit']),opt('RGB Keyboard','rgb_keyboard',['rgb keyboard']),
    opt('Numeric Keypad','numpad',['numeric keypad','numpad']),opt('Spill Resistant','spill_resistant',['spill resistant']),
  ]},
  { id: 'backlitKeyboard', label: 'Backlit Keyboard', param: 'backlit', type: 'multi', options: [
    opt('Backlit','yes',['backlit','yes']),opt('Non-Backlit','no',['non-backlit','no']),opt('RGB Backlit','rgb',['rgb']),opt('White Backlit','white',['white backlit']),
  ]},
  { id: 'fingerprint', label: 'Security & Login', param: 'security', type: 'multi', options: [
    opt('Fingerprint Reader','fingerprint',['fingerprint']),opt('Face Recognition / IR Camera','face_recognition',['face recognition','ir camera','windows hello']),opt('TPM 2.0','tpm',['tpm']),
    opt('Smart Card Reader','smart_card',['smart card']),opt('Kensington Lock','kensington_lock',['kensington']),opt('Privacy Shutter','privacy_shutter',['privacy shutter']),
  ]},
  { id: 'connectivity', label: 'Connectivity', param: 'connectivity', type: 'multi', options: [
    opt('Wi-Fi 6','wifi6',['wifi 6','wi-fi 6','ax']),opt('Wi-Fi 6E','wifi6e',['wifi 6e']),opt('Wi-Fi 7','wifi7',['wifi 7']),opt('Bluetooth 5.0+','bluetooth_5',['bluetooth 5']),
    opt('Ethernet / LAN','ethernet',['ethernet','lan','rj45']),opt('4G LTE','lte',['lte','4g']),opt('5G','5g',['5g']),opt('Thunderbolt 4','thunderbolt4',['thunderbolt 4']),opt('USB-C','usbc',['usb-c','usb type-c']),opt('HDMI','hdmi',['hdmi']),
  ]},
  { id: 'ports', label: 'Ports', param: 'ports', type: 'multi', options: [
    opt('USB-C / Type-C','usb_c',['usb-c','type-c']),opt('USB-A 3.0','usb_a_3',['usb 3.0','usb-a']),opt('USB-A 2.0','usb_a_2',['usb 2.0']),opt('Thunderbolt','thunderbolt',['thunderbolt']),opt('HDMI','hdmi_port',['hdmi']),
    opt('DisplayPort','displayport',['displayport']),opt('RJ45 Ethernet','rj45',['rj45','ethernet']),opt('SD Card Reader','sd_card',['sd card','micro sd']),opt('Audio Jack 3.5mm','audio_jack',['audio jack','3.5mm','headphone']),opt('VGA','vga',['vga']),
  ]},
  { id: 'wireless', label: 'Wireless', param: 'wireless', type: 'multi', options: [
    opt('Wi-Fi 5','wifi5',['wifi 5','ac']),opt('Wi-Fi 6','wifi_6',['wifi 6','ax']),opt('Wi-Fi 6E','wifi_6e',['6e']),opt('Wi-Fi 7','wifi_7',['wifi 7']),opt('Bluetooth 4.x','bt4',['bluetooth 4']),opt('Bluetooth 5.x','bt5',['bluetooth 5']),opt('NFC','nfc',['nfc']),
  ]},
  { id: 'battery', label: 'Battery', param: 'battery', type: 'multi', options: [
    opt('Up to 40Wh','40wh',['40wh','35wh','30wh']),opt('41-60Wh','41_60wh',['45wh','50wh','52wh','56wh']),opt('61-80Wh','61_80wh',['70wh','76wh','80wh']),opt('81Wh+','81wh_plus',['90wh','99wh']),
    opt('Fast Charging','fast_charge',['fast charge','rapid charge']),opt('Long Battery Life (10h+)','long_battery',['long battery','10 hours']),
  ]},
  { id: 'weight', label: 'Weight', param: 'weight', type: 'multi', options: [
    opt('Under 1 kg','under_1kg',['0.9kg','0.8kg']),opt('1.0 - 1.4 kg','1_1_4kg',['1.1kg','1.2kg','1.3kg','1.4kg']),opt('1.5 - 1.9 kg','1_5_1_9kg',['1.5kg','1.6kg','1.7kg','1.8kg']),
    opt('2.0 - 2.5 kg','2_2_5kg',['2.0kg','2.1kg','2.2kg','2.3kg','2.4kg','2.5kg']),opt('Over 2.5 kg','over_2_5kg',['2.6kg','3kg']),
  ]},
  { id: 'color', label: 'Color', param: 'color', type: 'multi', options: [
    opt('Black','black',['black']),opt('Silver','silver',['silver']),opt('Gray / Grey','gray',['gray','grey']),opt('White','white',['white']),opt('Blue','blue',['blue']),opt('Gold','gold',['gold']),
    opt('Green','green',['green']),opt('Red','red',['red']),opt('Pink','pink',['pink']),opt('Purple','purple',['purple']),opt('Brown','brown',['brown']),opt('Beige','beige',['beige']),
    opt('Graphite','graphite',['graphite']),opt('Midnight','midnight',['midnight']),opt('Space Gray','space_gray',['space gray']),
  ]},
  { id: 'material', label: 'Build / Material', param: 'material', type: 'multi', options: [
    opt('Aluminum','aluminum',['aluminum','aluminium','metal']),opt('Plastic','plastic',['plastic']),opt('Magnesium Alloy','magnesium',['magnesium']),opt('Carbon Fiber','carbon_fiber',['carbon fiber']),opt('Metal Chassis','metal',['metal chassis']),opt('Premium Build','premium',['premium']),
  ]},
  { id: 'warranty', label: 'Warranty', param: 'warranty', type: 'multi', options: [
    opt('No Warranty','none',['no warranty']),opt('3 Months','3m',['3 month']),opt('6 Months','6m',['6 month']),opt('1 Year','1y',['1 year','12 month']),opt('2 Years','2y',['2 year','24 month']),opt('3 Years','3y',['3 year','36 month']),opt('International Warranty','international',['international']),opt('Local Warranty','local',['local warranty']),opt('Official Brand Warranty','official',['official']),
  ]},
  { id: 'formFactor', label: 'Form Factor', param: 'formFactor', type: 'multi', options: [
    opt('Laptop','laptop',['laptop']),opt('Ultrabook','ultrabook',['ultrabook']),opt('Gaming Laptop','gaming_laptop',['gaming laptop']),opt('Business Laptop','business_laptop',['business']),opt('2-in-1','2in1',['2-in-1','convertible']),
    opt('Workstation','workstation',['workstation']),opt('Desktop Tower','desktop_tower',['tower','desktop']),opt('All-in-One','aio',['all-in-one','aio']),opt('Mini PC','mini_pc',['mini pc']),opt('Monitor','monitor',['monitor']),opt('Server / Rack','server',['server','rack']),
  ]},
  { id: 'usage', label: 'Usage / Purpose', param: 'usage', type: 'multi', options: [
    opt('Business / Office','business',['business','office']),opt('Student / Education','student',['student','education']),opt('Gaming','gaming',['gaming']),opt('Content Creation','content_creation',['content creation','creator']),
    opt('Programming / Development','programming',['programming','developer']),opt('Graphic Design','graphic_design',['graphic design']),opt('Video Editing','video_editing',['video editing']),opt('Home / Everyday','home',['home','everyday']),
    opt('Engineering / CAD','engineering',['engineering','cad']),opt('Server / Networking','server_networking',['server','networking']),
  ]},
  { id: 'camera', label: 'Camera / Webcam', param: 'camera', type: 'multi', options: [
    opt('HD Webcam','hd',['hd webcam','720p']),opt('FHD Webcam','fhd',['fhd webcam','1080p']),opt('IR Camera','ir',['ir camera']),opt('Privacy Shutter','camera_shutter',['privacy shutter']),opt('No Webcam','no_webcam',['no webcam']),
  ]},
  { id: 'audio', label: 'Audio', param: 'audio', type: 'multi', options: [
    opt('Stereo Speakers','stereo',['stereo']),opt('Dolby Audio','dolby',['dolby']),opt('DTS Audio','dts',['dts']),opt('Harman / Kardon','harman',['harman']),opt('Bang & Olufsen','b&o',['bang & olufsen']),opt('AI Noise Canceling Mic','ai_mic',['noise cancel']),
  ]},
  { id: 'security', label: 'Enterprise Security', param: 'enterpriseSecurity', type: 'multi', options: [
    opt('TPM Chip','tpm_chip',['tpm']),opt('BIOS Password','bios_password',['bios']),opt('Kensington Slot','kensington',['kensington']),opt('Smart Card','smartcard',['smart card']),opt('Fingerprint','fingerprint_security',['fingerprint']),opt('Windows Hello','windows_hello',['windows hello']),
  ]},
  { id: 'networking', label: 'Networking / Infrastructure', param: 'networking', type: 'multi', options: [
    opt('Managed Switch','managed_switch',['managed switch']),opt('Unmanaged Switch','unmanaged_switch',['unmanaged']),opt('PoE / PoE+','poe',['poe']),opt('Gigabit Ethernet','gigabit',['gigabit']),opt('10GbE','10gbe',['10gb']),
    opt('Rackmount','rackmount',['rackmount','rack']),opt('Firewall / Gateway','firewall',['firewall','gateway']),opt('Access Point / Wi-Fi','access_point',['access point','wifi']),opt('Router','router',['router']),opt('SFP / Fiber','sfp',['sfp','fiber']),
  ]},
  { id: 'monitorFeature', label: 'Monitor Features', param: 'monitorFeature', type: 'multi', options: [
    opt('Curved','curved',['curved']),opt('Flat','flat',['flat']),opt('Frameless / Slim Bezel','frameless',['frameless','slim bezel']),opt('Built-in Speakers','speakers',['speakers']),opt('Height Adjustable','height_adjustable',['height adjustable']),
    opt('VESA Mount','vesa',['vesa']),opt('USB-C Display','usb_c_display',['usb-c']),opt('HDR','hdr',['hdr']),opt('G-Sync / FreeSync','adaptive_sync',['g-sync','freesync','adaptive sync']),
  ]},
  { id: 'cooling', label: 'Cooling / Performance', param: 'cooling', type: 'multi', options: [
    opt('Standard Cooling','standard',['standard cooling']),opt('Dual Fan','dual_fan',['dual fan']),opt('Vapor Chamber','vapor_chamber',['vapor chamber']),opt('Advanced Thermal','advanced_thermal',['thermal']),opt('Silent / Quiet','silent',['silent','quiet']),
  ]},
  { id: 'power', label: 'Power / Charger', param: 'power', type: 'multi', options: [
    opt('USB-C Charging','usb_c_charging',['usb-c charging']),opt('65W Charger','65w',['65w']),opt('90W Charger','90w',['90w']),opt('120W+ Charger','120w_plus',['120w','135w','180w','230w']),opt('Included Power Adapter','adapter_included',['adapter']),
  ]},
  { id: 'memorySpeed', label: 'RAM Speed', param: 'ramSpeed', type: 'multi', options: [
    opt('2133 MHz','2133',['2133']),opt('2400 MHz','2400',['2400']),opt('2666 MHz','2666',['2666']),opt('2933 MHz','2933',['2933']),opt('3200 MHz','3200',['3200']),opt('3600 MHz','3600',['3600']),
    opt('4000 MHz','4000',['4000']),opt('4266 MHz','4266',['4266']),opt('4800 MHz','4800',['4800']),opt('5200 MHz','5200',['5200']),opt('5600 MHz','5600',['5600']),opt('6000 MHz+','6000_plus',['6000','6400'])
  ]},
  { id: 'graphicsMemory', label: 'Graphics Memory (VRAM)', param: 'vram', type: 'multi', options: [
    opt('Shared','shared',['shared']),opt('2 GB VRAM','2gb',['2gb vram','2 gb']),opt('4 GB VRAM','4gb',['4gb vram','4 gb']),opt('6 GB VRAM','6gb',['6gb vram','6 gb']),opt('8 GB VRAM','8gb',['8gb vram','8 gb']),
    opt('10 GB VRAM','10gb',['10gb']),opt('12 GB VRAM','12gb',['12gb']),opt('16 GB VRAM','16gb',['16gb']),opt('24 GB+ VRAM','24gb_plus',['24gb'])
  ]},
  { id: 'aspectRatio', label: 'Aspect Ratio', param: 'aspectRatio', type: 'multi', options: [
    opt('16:9','16_9',['16:9']),opt('16:10','16_10',['16:10']),opt('3:2','3_2',['3:2']),opt('21:9 Ultrawide','21_9',['21:9','ultrawide']),opt('4:3','4_3',['4:3'])
  ]},
  { id: 'brightness', label: 'Display Brightness', param: 'brightness', type: 'multi', options: [
    opt('250 nits','250',['250 nits']),opt('300 nits','300',['300 nits']),opt('400 nits','400',['400 nits']),opt('500 nits','500',['500 nits']),opt('600 nits+','600_plus',['600 nits','1000 nits'])
  ]},
  { id: 'storageBrand', label: 'Storage Brand', param: 'storageBrand', type: 'multi', options: [
    opt('Samsung','samsung',['samsung']),opt('Western Digital','wd',['western digital','wd']),opt('Seagate','seagate',['seagate']),opt('Crucial','crucial',['crucial']),opt('Kingston','kingston',['kingston']),
    opt('ADATA','adata',['adata']),opt('Lexar','lexar',['lexar']),opt('Toshiba','toshiba',['toshiba']),opt('SanDisk','sandisk',['sandisk']),opt('SK hynix','skhynix',['sk hynix'])
  ]},
  { id: 'ramSlots', label: 'Memory Slots / Expandability', param: 'ramSlots', type: 'multi', options: [
    opt('1 Slot','1',['1 slot']),opt('2 Slots','2',['2 slots']),opt('4 Slots','4',['4 slots']),opt('Upgradeable','upgradeable',['upgradeable']),opt('Non-upgradeable','non_upgradeable',['non-upgradeable','soldered'])
  ]},
  { id: 'maxRam', label: 'Max Supported RAM', param: 'maxRam', type: 'multi', options: [
    opt('Up to 8 GB','8gb',['8gb']),opt('Up to 16 GB','16gb',['16gb']),opt('Up to 32 GB','32gb',['32gb']),opt('Up to 64 GB','64gb',['64gb']),opt('Up to 128 GB','128gb',['128gb'])
  ]},
  { id: 'opticalDrive', label: 'Optical Drive', param: 'opticalDrive', type: 'multi', options: [
    opt('No Optical Drive','none',['no optical']),opt('DVD-RW','dvd_rw',['dvd']),opt('Blu-ray','bluray',['blu-ray'])
  ]},
  { id: 'networkSpeed', label: 'Network Speed', param: 'networkSpeed', type: 'multi', options: [
    opt('10/100 Mbps','fast_eth',['10/100']),opt('Gigabit (1Gbps)','1g',['gigabit','1gbps']),opt('2.5GbE','2_5g',['2.5g']),opt('10GbE','10g',['10g']),opt('Wireless Only','wireless_only',['wireless only'])
  ]},
  { id: 'releaseYear', label: 'Model Year', param: 'year', type: 'multi', options: [
    opt('2026','2026',['2026']),opt('2025','2025',['2025']),opt('2024','2024',['2024']),opt('2023','2023',['2023']),opt('2022','2022',['2022']),opt('2021 or older','2021_older',['2021','2020'])
  ]},
  { id: 'priceBand', label: 'Price Band', param: 'priceBand', type: 'multi', options: [
    opt('Under AED 500','under_500',['under 500']),opt('AED 500 - 999','500_999',['500-999']),opt('AED 1,000 - 1,999','1000_1999',['1000-1999']),opt('AED 2,000 - 2,999','2000_2999',['2000-2999']),
    opt('AED 3,000 - 4,999','3000_4999',['3000-4999']),opt('AED 5,000 - 7,999','5000_7999',['5000-7999']),opt('AED 8,000 - 11,999','8000_11999',['8000-11999']),opt('AED 12,000+','12000_plus',['12000+'])
  ]},
  { id: 'cpuModelLine', label: 'Processor Model Line', param: 'cpuModel', type: 'multi', options: [
    opt('Intel Core i3-10xxx','i3_10',['i3-10']),opt('Intel Core i3-11xxx','i3_11',['i3-11']),opt('Intel Core i5-11xxx','i5_11',['i5-11']),opt('Intel Core i5-12xxx','i5_12',['i5-12']),opt('Intel Core i5-13xxx','i5_13',['i5-13']),opt('Intel Core i5-14xxx','i5_14',['i5-14']),
    opt('Intel Core i7-11xxx','i7_11',['i7-11']),opt('Intel Core i7-12xxx','i7_12',['i7-12']),opt('Intel Core i7-13xxx','i7_13',['i7-13']),opt('Intel Core i7-14xxx','i7_14',['i7-14']),opt('Intel Core i9-12xxx','i9_12',['i9-12']),opt('Intel Core i9-13xxx','i9_13',['i9-13']),opt('Intel Core i9-14xxx','i9_14',['i9-14']),
    opt('Intel Ultra 5 1xx','u5_1',['ultra 5 1']),opt('Intel Ultra 7 1xx','u7_1',['ultra 7 1']),opt('Intel Ultra 9 1xx','u9_1',['ultra 9 1']),opt('AMD Ryzen 5 5xxx','r5_5',['ryzen 5 5']),opt('AMD Ryzen 5 7xxx','r5_7',['ryzen 5 7']),opt('AMD Ryzen 7 5xxx','r7_5',['ryzen 7 5']),opt('AMD Ryzen 7 7xxx','r7_7',['ryzen 7 7']),opt('AMD Ryzen 7 8xxx','r7_8',['ryzen 7 8']),opt('AMD Ryzen 9 7xxx','r9_7',['ryzen 9 7']),opt('AMD Ryzen 9 8xxx','r9_8',['ryzen 9 8'])
  ]},
  { id: 'screenFeature', label: 'Screen Features', param: 'screenFeature', type: 'multi', options: [
    opt('Touchscreen','touch',['touch']),opt('Non-touch','non_touch',['non-touch']),opt('Anti-glare','anti_glare',['anti-glare']),opt('Narrow Bezel','narrow_bezel',['narrow bezel']),opt('High Brightness','high_brightness',['high brightness']),
    opt('Color Accurate','color_accurate',['color accurate','srgb','dcip3']),opt('Eye Care / Low Blue Light','eye_care',['eye care','low blue light']),opt('360° Hinge','hinge_360',['360']),opt('Foldable','foldable',['foldable'])
  ]},
  { id: 'keyboardLayout', label: 'Keyboard Layout / Features', param: 'keyboardLayout', type: 'multi', options: [
    opt('US English','us',['us english']),opt('UK English','uk',['uk english']),opt('Arabic-English','ar_en',['arabic']),opt('Backlit White','backlit_white',['white backlit']),opt('Backlit RGB','backlit_rgb',['rgb']),
    opt('Per-key RGB','per_key_rgb',['per-key']),opt('Numeric Keypad','numeric',['numeric keypad']),opt('Large Touchpad','large_touchpad',['large touchpad'])
  ]},
  { id: 'connectivityExtra', label: 'Additional Connectivity', param: 'connectivityExtra', type: 'multi', options: [
    opt('Wi-Fi','wifi',['wifi']),opt('Bluetooth','bluetooth',['bluetooth']),opt('LAN Port','lan',['lan','ethernet']),opt('SIM / Cellular','sim',['sim','lte','5g']),opt('Thunderbolt','tb',['thunderbolt']),
    opt('USB4','usb4',['usb4']),opt('HDMI 2.0','hdmi2',['hdmi 2.0']),opt('HDMI 2.1','hdmi21',['hdmi 2.1']),opt('DisplayPort 1.4','dp14',['displayport 1.4']),opt('Mini DisplayPort','mini_dp',['mini displayport'])
  ]},
  { id: 'deviceCategory', label: 'Device Category', param: 'deviceType', type: 'multi', options: [
    opt('Laptops','laptops',['laptop']),opt('Gaming Laptops','gaming_laptops',['gaming laptop']),opt('Desktops','desktops',['desktop']),opt('All-in-One PCs','aio_pcs',['all in one','aio']),opt('Monitors','monitors',['monitor']),
    opt('Components','components',['component']),opt('Storage Drives','storage_drives',['storage','ssd','hdd']),opt('Memory (RAM)','memory_ram',['ram']),opt('Processors','processors',['processor','cpu']),opt('Networking','networking',['network','switch','router']),
    opt('Printers','printers',['printer']),opt('Accessories','accessories',['accessory']),opt('Peripherals','peripherals',['peripheral']),opt('UPS / Power','ups_power',['ups','power'])
  ]}
,
  { id: 'brandSeries', label: 'Brand Series / Model Line', param: 'series', type: 'multi', options: [
    opt('Acer Aspire','acer_aspire',['aspire']),opt('Acer Swift','acer_swift',['swift']),opt('Acer Nitro','acer_nitro',['nitro']),opt('Acer Predator','acer_predator',['predator']),opt('Acer TravelMate','acer_travelmate',['travelmate']),
    opt('ASUS VivoBook','asus_vivobook',['vivobook']),opt('ASUS ZenBook','asus_zenbook',['zenbook']),opt('ASUS ROG','asus_rog',['rog']),opt('ASUS TUF','asus_tuf',['tuf']),opt('ASUS ExpertBook','asus_expertbook',['expertbook']),
    opt('Dell Inspiron','dell_inspiron',['inspiron']),opt('Dell Vostro','dell_vostro',['vostro']),opt('Dell Latitude','dell_latitude',['latitude']),opt('Dell XPS','dell_xps',['xps']),opt('Dell Alienware','dell_alienware',['alienware']),opt('Dell OptiPlex','dell_optiplex',['optiplex']),opt('Dell Precision','dell_precision',['precision']),
    opt('HP Pavilion','hp_pavilion',['pavilion']),opt('HP Envy','hp_envy',['envy']),opt('HP Spectre','hp_spectre',['spectre']),opt('HP Victus','hp_victus',['victus']),opt('HP Omen','hp_omen',['omen']),opt('HP EliteBook','hp_elitebook',['elitebook']),opt('HP ProBook','hp_probook',['probook']),opt('HP ZBook','hp_zbook',['zbook']),
    opt('Lenovo IdeaPad','lenovo_ideapad',['ideapad']),opt('Lenovo ThinkPad','lenovo_thinkpad',['thinkpad']),opt('Lenovo ThinkBook','lenovo_thinkbook',['thinkbook']),opt('Lenovo Legion','lenovo_legion',['legion']),opt('Lenovo LOQ','lenovo_loq',['loq']),opt('Lenovo Yoga','lenovo_yoga',['yoga']),
    opt('MSI Katana','msi_katana',['katana']),opt('MSI Cyborg','msi_cyborg',['cyborg']),opt('MSI Thin','msi_thin',['thin']),opt('MSI Modern','msi_modern',['modern']),opt('MSI Prestige','msi_prestige',['prestige']),opt('MSI Raider','msi_raider',['raider']),
    opt('Apple MacBook Air','macbook_air',['macbook air']),opt('Apple MacBook Pro','macbook_pro',['macbook pro']),opt('Apple iMac','imac',['imac']),opt('Apple Mac Mini','mac_mini',['mac mini'])
  ]},
  { id: 'graphicsSeries', label: 'Graphics Series', param: 'gpuSeries', type: 'multi', options: [
    opt('GeForce GTX 10 Series','gtx_10',['gtx 10']),opt('GeForce GTX 16 Series','gtx_16',['gtx 16']),opt('GeForce RTX 20 Series','rtx_20',['rtx 20']),opt('GeForce RTX 30 Series','rtx_30',['rtx 30']),opt('GeForce RTX 40 Series','rtx_40',['rtx 40']),opt('GeForce RTX 50 Series','rtx_50',['rtx 50']),
    opt('Radeon RX 5000','rx_5000',['rx 5']),opt('Radeon RX 6000','rx_6000',['rx 6']),opt('Radeon RX 7000','rx_7000',['rx 7']),opt('Intel UHD Graphics','uhd_series',['uhd']),opt('Intel Iris Xe Graphics','iris_xe_series',['iris xe']),opt('Intel Arc Graphics','arc_series',['arc']),opt('Apple Integrated GPU','apple_integrated',['apple gpu'])
  ]},
  { id: 'displaySizeDetailed', label: 'Exact Display Size', param: 'displayExact', type: 'multi', options: [
    opt('10.1 inch','10_1',['10.1']),opt('11.6 inch','11_6',['11.6']),opt('12.4 inch','12_4',['12.4']),opt('13.3 inch','13_3',['13.3']),opt('13.4 inch','13_4',['13.4']),opt('13.5 inch','13_5',['13.5']),opt('13.6 inch','13_6',['13.6']),
    opt('14.0 inch','14_0',['14.0','14 inch']),opt('14.2 inch','14_2',['14.2']),opt('14.5 inch','14_5',['14.5']),opt('15.0 inch','15_0',['15.0']),opt('15.3 inch','15_3',['15.3']),opt('15.6 inch','15_6',['15.6']),opt('16.0 inch','16_0',['16.0']),opt('16.1 inch','16_1',['16.1']),opt('16.2 inch','16_2',['16.2']),opt('17.3 inch','17_3',['17.3']),opt('18 inch','18_0',['18'])
  ]},
  { id: 'storageCapacityDetailed', label: 'Exact Storage Capacity', param: 'storageExact', type: 'multi', options: [
    opt('128GB','128gb',['128gb']),opt('256GB','256gb',['256gb']),opt('512GB','512gb',['512gb']),opt('1TB','1tb',['1tb']),opt('2TB','2tb',['2tb']),opt('4TB','4tb',['4tb']),opt('8TB','8tb',['8tb']),opt('16TB','16tb',['16tb'])
  ]},
  { id: 'ramCapacityDetailed', label: 'Exact RAM Capacity', param: 'ramExact', type: 'multi', options: [
    opt('4GB','4gb',['4gb']),opt('8GB','8gb',['8gb']),opt('12GB','12gb',['12gb']),opt('16GB','16gb',['16gb']),opt('24GB','24gb',['24gb']),opt('32GB','32gb',['32gb']),opt('64GB','64gb',['64gb']),opt('128GB','128gb',['128gb'])
  ]},
  { id: 'osEdition', label: 'OS Edition', param: 'osEdition', type: 'multi', options: [
    opt('Windows 11 Home','win11_home',['windows 11 home']),opt('Windows 11 Pro','win11_pro',['windows 11 pro']),opt('Windows 11 S','win11_s',['windows 11 s']),opt('Windows 10 Home','win10_home',['windows 10 home']),opt('Windows 10 Pro','win10_pro',['windows 10 pro']),
    opt('macOS Sonoma','sonoma',['sonoma']),opt('macOS Sequoia','sequoia',['sequoia']),opt('Ubuntu Linux','ubuntu',['ubuntu']),opt('FreeDOS','freedos',['freedos']),opt('No OS','no_os',['no os','dos'])
  ]},
  { id: 'portsDetailed', label: 'Port Types (Detailed)', param: 'portDetail', type: 'multi', options: [
    opt('USB Type-A','usb_a',['usb type-a','usb-a']),opt('USB Type-C','usb_c',['usb type-c','usb-c']),opt('USB 2.0','usb2',['usb 2.0']),opt('USB 3.2 Gen 1','usb32g1',['usb 3.2 gen 1']),opt('USB 3.2 Gen 2','usb32g2',['usb 3.2 gen 2']),
    opt('Thunderbolt 3','tb3',['thunderbolt 3']),opt('Thunderbolt 4','tb4',['thunderbolt 4']),opt('HDMI 1.4','hdmi14',['hdmi 1.4']),opt('HDMI 2.0','hdmi20',['hdmi 2.0']),opt('HDMI 2.1','hdmi21',['hdmi 2.1']),
    opt('RJ-45 LAN','rj45',['rj-45','rj45']),opt('SD Card Reader','sd',['sd card']),opt('microSD Card Reader','microsd',['microsd']),opt('Headphone/Mic Combo','audio_combo',['headphone','combo jack']),opt('DC-in','dcin',['dc-in'])
  ]},
  { id: 'connectivityStandard', label: 'Wireless Standard', param: 'wifiStd', type: 'multi', options: [
    opt('Wi-Fi 5 (802.11ac)','wifi5',['802.11ac','wifi 5']),opt('Wi-Fi 6 (802.11ax)','wifi6',['802.11ax','wifi 6']),opt('Wi-Fi 6E','wifi6e',['wifi 6e']),opt('Wi-Fi 7','wifi7',['wifi 7']),opt('Bluetooth 4.2','bt42',['bluetooth 4.2']),
    opt('Bluetooth 5.0','bt50',['bluetooth 5.0']),opt('Bluetooth 5.1','bt51',['bluetooth 5.1']),opt('Bluetooth 5.2','bt52',['bluetooth 5.2']),opt('Bluetooth 5.3','bt53',['bluetooth 5.3'])
  ]},
  { id: 'chassisColor', label: 'Chassis Color (Detailed)', param: 'chassisColor', type: 'multi', options: [
    opt('Jet Black','jet_black',['jet black']),opt('Pure Silver','pure_silver',['pure silver']),opt('Platinum Gray','platinum_gray',['platinum gray']),opt('Arctic Grey','arctic_grey',['arctic grey']),opt('Natural Silver','natural_silver',['natural silver']),
    opt('Mica Silver','mica_silver',['mica silver']),opt('Luna Grey','luna_grey',['luna grey']),opt('Storm Grey','storm_grey',['storm grey']),opt('Midnight Blue','midnight_blue',['midnight blue']),opt('Royal Blue','royal_blue',['royal blue']),
    opt('Rose Gold','rose_gold',['rose gold']),opt('Sandstone','sandstone',['sandstone']),opt('Chalkboard Gray','chalkboard_gray',['chalkboard gray'])
  ]},
  { id: 'warrantyDetail', label: 'Warranty Details', param: 'warrantyDetail', type: 'multi', options: [
    opt('1 Year Carry-in','1y_carryin',['carry-in']),opt('1 Year Onsite','1y_onsite',['onsite']),opt('2 Year Warranty','2y',['2 year']),opt('3 Year Warranty','3y',['3 year']),opt('Accidental Damage Protection','adp',['accidental damage']),
    opt('International Coverage','intl',['international']),opt('Local UAE Warranty','uae',['uae']),opt('Parts & Labor','parts_labor',['parts and labor'])
  ]}

];


export function normalizeSpecKey(key: string): string {
  return String(key || '').toLowerCase().replace(/^[^|]+|s*/, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function getProductSpecEntries(product: any): Array<{ key: string; value: string }> {
  const specs = product?.specifications;
  if (!specs || typeof specs !== 'object') return [];
  return Object.entries(specs).map(([k, v]) => ({ key: normalizeSpecKey(k), value: String(v ?? '').toLowerCase() }));
}

export function getProductTextBlob(product: any): string {
  const specValues = getProductSpecEntries(product).map(s => s.key + ' ' + s.value);
  return [
    product?.name, product?.title, product?.shortDescription, product?.description,
    product?.brandName, product?.categoryName, product?.sku, product?.color,
    ...(Array.isArray(product?.tags) ? product.tags : []),
    ...(Array.isArray(product?.features) ? product.features : []),
    ...specValues,
  ].filter(Boolean).join(' ').toLowerCase();
}

function specValue(product: any, keys: string[]): string {
  const entries = getProductSpecEntries(product);
  for (const key of keys) {
    const k = key.toLowerCase();
    const found = entries.find(e => e.key === k || e.key.includes(k));
    if (found) return found.value;
  }
  return '';
}

function hasAny(text: string, keywords: string[]): boolean { return keywords.some(k => text.includes(k.toLowerCase())); }
function numFrom(text: string): number | null { const m = text.match(/(d+(?:.d+)?)/); return m ? parseFloat(m[1]) : null; }

export function productMatchesFilterOption(product: any, group: CatalogFilterGroup, option: CatalogFilterOption): boolean {
  const text = getProductTextBlob(product);
  const kw = (option.keywords && option.keywords.length ? option.keywords : [option.value, option.label]).map(k=>k.toLowerCase());
  const specs = (keys: string[]) => specValue(product, keys);
  const ram = specs(['ram capacity','ram','memory','memory ram']);
  const storage = specs(['storage capacity','storage','ssd','hard drive']);
  const cpu = specs(['processor model','processor','cpu']);
  const gpu = specs(['graphics','gpu','video','graphic']);
  const screen = specs(['screen size','display size','size']);
  const resolution = specs(['display resolution','resolution']);
  const os = specs(['operating system','os']);
  const color = specs(['color','colour']) || String(product?.color || '').toLowerCase();
  const warranty = specs(['warranty']);
  const keyboard = specs(['keyboard']);
  const refresh = specs(['refresh rate']);
  const condition = specs(['condition']);
  const weight = specs(['weight']);
  const panel = specs(['display technology','panel','display type']);
  const cores = specs(['processor cores','cores']);
  const brand = String(product?.brandName || '').toLowerCase();
  const category = String(product?.categoryName || '').toLowerCase();
  const price = Number(product?.salePrice || product?.price || 0);
  const stock = Number(product?.stock ?? 0);

  switch (group.id) {
    case 'availability':
      if (option.value === 'in_stock') return stock > 0;
      if (option.value === 'out_of_stock') return stock <= 0;
      if (option.value === 'low_stock') return stock > 0 && stock <= 5;
      if (option.value === 'backorder') return Boolean(product?.allowBackorder);
      if (option.value === 'new_arrival') return Boolean(product?.isNew) || (Date.now() - new Date(product?.createdAt || 0).getTime()) < 1000*60*60*24*45;
      if (option.value === 'featured') return Boolean(product?.isFeatured);
      if (option.value === 'on_sale') return Boolean((product?.salePrice && product.salePrice < product.price) || (product?.compareAtPrice && product.compareAtPrice > price));
      return false;
    case 'condition': return hasAny(condition || text, kw);
    case 'brandTier': return brand.includes(option.label.toLowerCase()) || brand === option.value.toLowerCase();
    case 'ram': {
      if (option.value === 'expandable_ram') return hasAny(text, ['expandable','upgradable','upgradeable']);
      if (option.value === 'soldered_ram') return hasAny(text, ['soldered']);
      return hasAny(ram || text, kw);
    }
    case 'memoryType': return hasAny(ram + ' ' + text, kw);
    case 'storage': {
      if (option.value === 'dual_storage') return hasAny(text, ['dual storage','hdd+ssd','ssd+hdd','+']);
      if (option.value === 'expandable_storage') return hasAny(text, ['expandable storage','additional ssd','extra slot']);
      return hasAny(storage || text, kw);
    }
    case 'storageType': return hasAny(storage + ' ' + text, kw);
    case 'storageInterface': return hasAny(storage + ' ' + text, kw);
    case 'processorBrand': return hasAny(cpu + ' ' + brand + ' ' + text, kw);
    case 'processorFamily': return hasAny(cpu + ' ' + text, kw);
    case 'processorGeneration': return hasAny(cpu + ' ' + text, kw);
    case 'processorCores': {
      if (option.value === '20plus') { const n=numFrom(cores||cpu); return (n ?? 0) >= 20; }
      return hasAny(cores + ' ' + cpu + ' ' + text, kw);
    }
    case 'graphicsType':
      if (option.value === 'integrated') return hasAny(gpu + ' ' + text, ['integrated','intel uhd','intel iris','radeon graphics','shared']);
      if (option.value === 'dedicated') return hasAny(gpu + ' ' + text, ['rtx','gtx','nvidia','radeon rx','dedicated','geforce']);
      if (option.value === 'workstation_gpu') return hasAny(gpu + ' ' + text, ['quadro','rtx ada','pro graphics','firepro']);
      if (option.value === 'ai_npu') return hasAny(text, ['npu','ai engine','ai boost']);
      return hasAny(gpu + ' ' + text, kw);
    case 'graphicsBrand': return hasAny(gpu + ' ' + text, kw);
    case 'graphicsModel': return hasAny(gpu + ' ' + text, kw);
    case 'screenSize': return hasAny(screen + ' ' + text, kw);
    case 'displayResolution': return hasAny(resolution + ' ' + text, kw);
    case 'displayType': return hasAny(panel + ' ' + resolution + ' ' + text, kw);
    case 'refreshRate': return hasAny(refresh + ' ' + text, kw);
    case 'touchscreen':
      if (option.value === 'touchscreen') return hasAny(screen + ' ' + text, ['touch']);
      if (option.value === 'non_touch') return !hasAny(screen + ' ' + text, ['touchscreen','touch screen']);
      if (option.value === 'convertible') return hasAny(text, ['2-in-1','convertible','x360','360']);
      if (option.value === 'detachable') return hasAny(text, ['detachable']);
      if (option.value === 'stylus') return hasAny(text, ['stylus','pen']);
      return hasAny(text, kw);
    case 'operatingSystem': return hasAny(os + ' ' + text, kw);
    case 'keyboard': return hasAny(keyboard + ' ' + text, kw);
    case 'backlitKeyboard': {
      if (option.value === 'yes') return hasAny(keyboard + ' ' + text, ['backlit']);
      if (option.value === 'no') return !hasAny(keyboard + ' ' + text, ['backlit']);
      if (option.value === 'rgb') return hasAny(keyboard + ' ' + text, ['rgb']);
      if (option.value === 'white') return hasAny(keyboard + ' ' + text, ['white backlit']);
      return hasAny(keyboard + ' ' + text, kw);
    }
    case 'fingerprint': return hasAny(text, kw);
    case 'connectivity': return hasAny(text, kw);
    case 'ports': return hasAny(text, kw);
    case 'wireless': return hasAny(text, kw);
    case 'battery': return hasAny(text, kw);
    case 'weight': return hasAny(weight + ' ' + text, kw);
    case 'color': return hasAny(color + ' ' + text, kw);
    case 'material': return hasAny(text, kw);
    case 'warranty': return hasAny(warranty + ' ' + text, kw);
    case 'formFactor': return hasAny(category + ' ' + text, kw);
    case 'usage':
      if (option.value === 'business') return hasAny(category + ' ' + text, ['business','office','probook','elitebook','thinkpad','latitude','expertbook']);
      if (option.value === 'student') return hasAny(text, ['student','education','school','chromebook']);
      if (option.value === 'gaming') return hasAny(category + ' ' + text, ['gaming','rog','tuf','nitro','predator','legion','omen','katana']);
      if (option.value === 'home') return hasAny(text, ['home','everyday','aspire','inspiron','ideapad','vivobook']);
      return hasAny(text, kw);
    case 'camera': return hasAny(text, kw);
    case 'audio': return hasAny(text, kw);
    case 'security': return hasAny(text, kw);
    case 'networking': return hasAny(category + ' ' + text, kw);
    case 'monitorFeature': return hasAny(category + ' ' + text, kw);
    case 'cooling': return hasAny(text, kw);
    case 'power': return hasAny(text, kw);
    case 'memorySpeed': return hasAny(ram + ' ' + text, kw);
    case 'graphicsMemory': return hasAny(gpu + ' ' + text, kw);
    case 'aspectRatio': return hasAny(resolution + ' ' + text, kw);
    case 'brightness': return hasAny(text, kw);
    case 'storageBrand': return hasAny(text, kw);
    case 'ramSlots': return hasAny(text, kw);
    case 'maxRam': return hasAny(text, kw);
    case 'opticalDrive':
      if (option.value === 'none') return !hasAny(text, ['dvd','blu-ray','optical drive']);
      return hasAny(text, kw);
    case 'networkSpeed': return hasAny(text, kw);
    case 'releaseYear': return hasAny(text, kw);
    case 'priceBand':
      if (option.value === 'under_500') return price > 0 && price < 500;
      if (option.value === '500_999') return price >= 500 && price <= 999;
      if (option.value === '1000_1999') return price >= 1000 && price <= 1999;
      if (option.value === '2000_2999') return price >= 2000 && price <= 2999;
      if (option.value === '3000_4999') return price >= 3000 && price <= 4999;
      if (option.value === '5000_7999') return price >= 5000 && price <= 7999;
      if (option.value === '8000_11999') return price >= 8000 && price <= 11999;
      if (option.value === '12000_plus') return price >= 12000;
      return false;
    case 'cpuModelLine': return hasAny(cpu + ' ' + text, kw);
    case 'screenFeature': return hasAny(text, kw);
    case 'keyboardLayout': return hasAny(keyboard + ' ' + text, kw);
    case 'connectivityExtra': return hasAny(text, kw);
    case 'deviceCategory': return hasAny(category + ' ' + text, kw);
    case 'brandSeries': return hasAny(text, kw);
    case 'graphicsSeries': return hasAny(gpu + ' ' + text, kw);
    case 'displaySizeDetailed': return hasAny(screen + ' ' + text, kw);
    case 'storageCapacityDetailed': return hasAny(storage + ' ' + text, kw);
    case 'ramCapacityDetailed': return hasAny(ram + ' ' + text, kw);
    case 'osEdition': return hasAny(os + ' ' + text, kw);
    case 'portsDetailed': return hasAny(text, kw);
    case 'connectivityStandard': return hasAny(text, kw);
    case 'chassisColor': return hasAny(color + ' ' + text, kw);
    case 'warrantyDetail': return hasAny(warranty + ' ' + text, kw);
    default: return hasAny(text, kw);
  }
}

export function getSelectedValues(searchParams: URLSearchParams, param: string): string[] {
  const raw = searchParams.get(param);
  if (!raw) return [];
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

export function toggleParamValue(searchParams: URLSearchParams, param: string, value: string): URLSearchParams {
  const next = new URLSearchParams(searchParams.toString());
  const selected = new Set(getSelectedValues(next, param));
  if (selected.has(value)) selected.delete(value); else selected.add(value);
  if (selected.size === 0) next.delete(param); else next.set(param, Array.from(selected).join(','));
  next.delete('page');
  return next;
}

export function countActiveAdvancedFilters(searchParams: URLSearchParams): number {
  let count = 0;
  for (const g of CATALOG_FILTER_GROUPS) {
    count += getSelectedValues(searchParams, g.param).length;
  }
  return count;
}

export function productMatchesAdvancedFilters(product: any, searchParams: URLSearchParams): boolean {
  for (const group of CATALOG_FILTER_GROUPS) {
    const selected = getSelectedValues(searchParams, group.param);
    if (selected.length === 0) continue;
    const ok = selected.some(val => {
      const option = group.options.find(o => o.value === val);
      if (!option) return false;
      return productMatchesFilterOption(product, group, option);
    });
    if (!ok) return false;
  }
  return true;
}
