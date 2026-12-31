/**
 * Texts of the workbench in the three languages, one line per key: key | English | Português | Español.
 * kit.<id> names the objects of src/workshop/catalog.js; ws.* are the workbench screens.
 */
const TABLE = `
kit.pet2|2 L soda bottle|Garrafa PET 2 L|Botella PET 2 L
kit.pet2green|2 L green bottle|Garrafa verde 2 L|Botella verde 2 L
kit.pet2orange|2 L orange soda bottle|Garrafa de laranja 2 L|Botella de naranja 2 L
kit.pet2curvy|2 L curvy bottle|Garrafa 2 L com cintura|Botella 2 L con cintura
kit.pet2thick|2 L returnable bottle|Garrafa retornável 2 L|Botella retornable 2 L
kit.pet3|3 L bottle|Garrafa PET 3 L|Botella PET 3 L
kit.pet25|2.5 L bottle|Garrafa PET 2,5 L|Botella PET 2,5 L
kit.pet15|1.5 L bottle|Garrafa PET 1,5 L|Botella PET 1,5 L
kit.pet15thick|1.5 L returnable cola bottle|Coca-Cola retornável 1,5 L|Coca-Cola retornable 1,5 L
kit.pet1|1 L bottle|Garrafa PET 1 L|Botella PET 1 L
kit.pet600|600 ml bottle|Garrafa PET 600 ml|Botella PET 600 ml
kit.pet250|250 ml bottle|Garrafinha 250 ml|Botellita 250 ml
kit.water15|1.5 L water bottle|Garrafa de água 1,5 L|Botella de agua 1,5 L
kit.water500|500 ml water bottle|Garrafa de água 500 ml|Botella de agua 500 ml
kit.sport|Sports drink bottle|Garrafa de isotônico|Botella de isotónico
kit.preform|PET preform tube|Tubete PET (pré-forma)|Tubo PET (preforma)
kit.towelRoll|Paper towel roll|Rolo de papel-toalha|Rollo de papel de cocina
kit.toiletRoll|Toilet paper roll|Rolo de papel higiênico|Rollo de papel higiénico
kit.foilRoll|Foil roll|Rolo de papel-alumínio|Rollo de papel de aluminio
kit.giftRoll|Gift wrap roll|Rolo de papel de presente|Rollo de papel de regalo
kit.mailTube|Mailing tube|Tubo de correio|Tubo de correo
kit.kraftThin|Kraft tube 25 mm|Tubo kraft 25 mm|Tubo kraft 25 mm
kit.kraftMid|Kraft tube 42 mm|Tubo kraft 42 mm|Tubo kraft 42 mm
kit.kraftWide|Kraft tube 66 mm|Tubo kraft 66 mm|Tubo kraft 66 mm
kit.cardstock|Rolled cardstock|Cartolina enrolada|Cartulina enrollada
kit.snackCan|Potato chip can|Lata de batata|Lata de papas
kit.sodaCan|350 ml soda can|Latinha 350 ml|Lata 350 ml
kit.tallCan|Tall drink can|Latão 473 ml|Lata alta 473 ml
kit.tinCan|Food tin|Lata de conserva|Lata de conserva
kit.pvc20|PVC pipe 20 mm|Cano PVC 20 mm|Tubo PVC 20 mm
kit.pvc25|PVC pipe 25 mm|Cano PVC 25 mm|Tubo PVC 25 mm
kit.pvc40|PVC pipe 40 mm|Cano PVC 40 mm|Tubo PVC 40 mm
kit.pvc50|PVC pipe 50 mm|Cano PVC 50 mm|Tubo PVC 50 mm
kit.conduit|Yellow conduit|Eletroduto amarelo|Conducto amarillo
kit.bamboo|Bamboo|Bambu|Bambú
kit.poolNoodle|Pool noodle|Espaguete de piscina|Churro de piscina
kit.carbonTube|Carbon fiber tube|Tubo de fibra de carbono|Tubo de fibra de carbono
kit.fiberTube|Fiberglass tube|Tubo de fibra de vidro|Tubo de fibra de vidrio
kit.acrylicTube|Acrylic tube|Tubo de acrílico|Tubo de acrílico
kit.pingpong|Ping-pong ball|Bola de pingue-pongue|Pelota de ping-pong
kit.tennis|Tennis ball|Bola de tênis|Pelota de tenis
kit.foamBall75|Styrofoam ball 75 mm|Bola de isopor 75 mm|Bola de telgopor 75 mm
kit.foamBall100|Styrofoam ball 100 mm|Bola de isopor 100 mm|Bola de telgopor 100 mm
kit.foamBall50|Styrofoam ball 50 mm|Bola de isopor 50 mm|Bola de telgopor 50 mm
kit.foamCone|Styrofoam cone|Cone de isopor|Cono de telgopor
kit.foamConeBig|Large styrofoam cone|Cone de isopor grande|Cono de telgopor grande
kit.plasticEgg|Half plastic egg|Meio ovo de plástico|Medio huevo de plástico
kit.partyHat|Party hat|Chapéu de festa|Gorro de fiesta
kit.paperCone|Paper cone|Cone de papel|Cono de papel
kit.funnel|Kitchen funnel|Funil de cozinha|Embudo de cocina
kit.cup200|200 ml plastic cup|Copo descartável 200 ml|Vaso descartable 200 ml
kit.paperCup|Paper coffee cup|Copo de café de papel|Vaso de café de papel
kit.yogurt|Yogurt pot|Pote de iogurte|Vasito de yogur
kit.printedOgive|3D printed nose 42 mm|Bico impresso em 3D 42 mm|Punta impresa en 3D 42 mm
kit.printedBig|3D printed nose 105 mm|Bico impresso em 3D 105 mm|Punta impresa en 3D 105 mm
kit.printedNose15|3D printed short nose, 1.5 L|Bico curto impresso em 3D, 1,5 L|Punta corta impresa en 3D, 1,5 L
kit.printedLong15|3D printed long nose, 1.5 L|Bico longo impresso em 3D, 1,5 L|Punta larga impresa en 3D, 1,5 L
kit.printedTail15|3D printed long tail, 1.5 L|Cauda longa impressa em 3D, 1,5 L|Cola larga impresa en 3D, 1,5 L
kit.printedShort15|3D printed short tail, 1.5 L|Cauda curta impressa em 3D, 1,5 L|Cola corta impresa en 3D, 1,5 L
kit.printedNose2|3D printed short nose, 2 L|Bico curto impresso em 3D, 2 L|Punta corta impresa en 3D, 2 L
kit.printedTail2|3D printed long tail, 2 L|Cauda longa impressa em 3D, 2 L|Cola larga impresa en 3D, 2 L
kit.balsaNose|Balsa nose 25 mm|Bico de balsa 25 mm|Punta de balsa 25 mm
kit.spinTop|Wooden spinning top|Pião de madeira|Trompo de madera
kit.softBall|Foam ball|Bola de espuma|Pelota de espuma
kit.shampooCap|Shampoo cap|Tampa de xampu|Tapa de champú
kit.polionda2|Corrugated plastic 2 mm|Polionda 2 mm|Cartonplast 2 mm
kit.polionda3|Corrugated plastic 3 mm|Polionda 3 mm|Cartonplast 3 mm
kit.folder|Plastic folder|Pasta plástica|Carpeta plástica
kit.petSheet|PET bottle sheet|Chapa de garrafa PET|Lámina de botella PET
kit.foamBoard|Foam board 5 mm|Papel pluma 5 mm|Cartón pluma 5 mm
kit.foamTray|Styrofoam tray|Bandeja de isopor|Bandeja de telgopor
kit.corrugated|Corrugated cardboard|Papelão ondulado|Cartón corrugado
kit.pizzaBox|Pizza box|Caixa de pizza|Caja de pizza
kit.cerealBox|Cereal box|Caixa de cereal|Caja de cereal
kit.milkCarton|Milk carton|Caixa de leite|Caja de leche
kit.eva|EVA foam 5 mm|EVA 5 mm|Goma EVA 5 mm
kit.cd|Old CD|CD velho|CD viejo
kit.xray|X-ray film|Chapa de raio X|Placa de rayos X
kit.iceLid|Ice cream lid|Tampa de sorvete|Tapa de helado
kit.ruler|Plastic ruler|Régua de plástico|Regla de plástico
kit.acrylic|Acrylic 2 mm|Acrílico 2 mm|Acrílico 2 mm
kit.plasticCard|Plastic card|Cartão de plástico|Tarjeta de plástico
kit.pvcCeiling|PVC ceiling panel|Forro de PVC|Panel de PVC
kit.foamPvc|PVC foam board 3 mm|PVC expandido 3 mm|PVC espumado 3 mm
kit.balsa2|Balsa 2 mm|Balsa 2 mm|Balsa 2 mm
kit.balsa3|Balsa 3 mm|Balsa 3 mm|Balsa 3 mm
kit.popsicle|Popsicle sticks|Palitos de picolé|Palitos de helado
kit.plywood3|Plywood 3 mm|Compensado 3 mm|Contrachapado 3 mm
kit.mdf3|MDF 3 mm|MDF 3 mm|MDF 3 mm
kit.aluminum1|Aluminum 1 mm|Alumínio 1 mm|Aluminio 1 mm
kit.canSheet|Soda can sheet|Chapa de latinha|Chapa de lata
kit.carbon1|Carbon fiber 1 mm|Fibra de carbono 1 mm|Fibra de carbono 1 mm
kit.fiber15|Fiberglass 1.5 mm|Fibra de vidro 1,5 mm|Fibra de vidrio 1,5 mm
kit.printed1|3D printed sheet 1 mm, sharp edges|Placa impressa em 3D 1 mm, bordas finas|Placa impresa en 3D 1 mm, bordes finos
kit.printed2|3D printed sheet 2 mm|Placa impressa em 3D 2 mm|Placa impresa en 3D 2 mm
kit.clay|Modeling clay|Massa de modelar|Plastilina
kit.waterBalloon|Water balloon|Balão com água|Globo con agua
kit.sandBag|Bag of sand|Saquinho de areia|Bolsita de arena
kit.riceBag|Bag of rice|Saquinho de arroz|Bolsita de arroz
kit.nuts|Steel nuts|Porcas de aço|Tuercas de acero
kit.bolt|Steel bolts|Parafusos de aço|Tornillos de acero
kit.washers|Steel washers|Arruelas de aço|Arandelas de acero
kit.coins|Coins|Moedas|Monedas
kit.marbles|Glass marbles|Bolinhas de gude|Canicas
kit.sinkers|Fishing sinkers|Chumbadas de pesca|Plomadas de pesca
kit.pebbles|Pebbles|Pedrinhas|Piedritas
kit.epoxyPutty|Epoxy putty|Massa epóxi|Masilla epoxi
kit.plaster|Plaster|Gesso|Yeso
kit.battery|AA batteries|Pilhas AA|Pilas AA
kit.egg|Egg passenger|Ovo passageiro|Huevo pasajero
kit.altimeter|Altimeter|Altímetro|Altímetro
kit.camera|Mini camera|Minicâmera|Minicámara
kit.trashBag|Trash bag|Saco de lixo|Bolsa de basura
kit.shopBag|Shopping bag|Sacola de mercado|Bolsa de compras
kit.umbrella|Old umbrella|Guarda-chuva velho|Paraguas viejo
kit.nonwoven|Nonwoven fabric|TNT|Friselina
kit.ripstop|Ripstop nylon|Náilon ripstop|Nailon ripstop
kit.emergencyFoil|Emergency blanket|Manta térmica|Manta térmica
kit.newspaperChute|Newspaper|Jornal|Periódico
kit.crepeStreamer|Crepe paper streamer|Fita de papel crepom|Cinta de papel crepé
kit.barrierTape|Barrier tape streamer|Fita zebrada|Cinta de peligro
kit.ductTape|Silver duct tape|Fita silver tape|Cinta americana
kit.ductBlack|Black duct tape|Silver tape preta|Cinta americana negra
kit.clearTape|Clear packing tape|Fita adesiva transparente|Cinta de embalar
kit.electricBlack|Black electrical tape|Fita isolante preta|Cinta aislante negra
kit.electricRed|Red electrical tape|Fita isolante vermelha|Cinta aislante roja
kit.electricBlue|Blue electrical tape|Fita isolante azul|Cinta aislante azul
kit.electricYellow|Yellow electrical tape|Fita isolante amarela|Cinta aislante amarilla
kit.maskingTape|Masking tape|Fita crepe|Cinta de papel
kit.doubleSided|Double-sided tape|Fita dupla face|Cinta doble faz
kit.hotGlue|Hot glue|Cola quente|Silicona caliente
kit.silicone|Silicone sealant|Silicone|Sellador de silicona
kit.superGlue|Super glue|Cola instantânea|Pegamento instantáneo
kit.epoxyGlue|Epoxy glue|Cola epóxi|Pegamento epoxi
kit.straw|Drinking straw|Canudinho|Pajita
kit.penTube|Pen barrel|Tubo de caneta|Tubo de bolígrafo
kit.pvcRing|PVC ring|Anel de cano PVC|Anillo de PVC
kit.paperGuide|Paper tube|Tubinho de papel|Tubito de papel
kit.sprayRed|Red spray|Spray vermelho|Aerosol rojo
kit.sprayOrange|Orange spray|Spray laranja|Aerosol naranja
kit.sprayYellow|Yellow spray|Spray amarelo|Aerosol amarillo
kit.sprayGreen|Green spray|Spray verde|Aerosol verde
kit.sprayBlue|Blue spray|Spray azul|Aerosol azul
kit.sprayPurple|Purple spray|Spray roxo|Aerosol violeta
kit.sprayPink|Pink spray|Spray rosa|Aerosol rosa
kit.sprayWhite|White spray|Spray branco|Aerosol blanco
kit.sprayBlack|Black spray|Spray preto|Aerosol negro
kit.spraySilver|Silver spray|Spray prata|Aerosol plateado
kit.foilWrap|Aluminum foil|Papel-alumínio|Papel de aluminio
kit.newsWrap|Newspaper and glue|Jornal e cola|Periódico y cola
kit.giftWrap|Gift wrap|Papel de presente|Papel de regalo
kit.contactChecker|Checkered vinyl|Adesivo xadrez|Vinilo a cuadros
kit.contactStripes|Striped vinyl|Adesivo listrado|Vinilo a rayas
kit.contactWood|Wood vinyl|Adesivo madeira|Vinilo madera
kit.contactFlames|Flame vinyl|Adesivo de chamas|Vinilo de llamas
kit.contactStars|Star vinyl|Adesivo de estrelas|Vinilo de estrellas
kit.waterPump|Water and air|Água e ar|Agua y aire
kit.vinegarSoda|Vinegar and baking soda|Vinagre e bicarbonato|Vinagre y bicarbonato
kit.motorHalfA3|Motor 1/2A3|Motor 1/2A3|Motor 1/2A3
kit.motorA8|Motor A8|Motor A8|Motor A8
kit.motorB6|Motor B6|Motor B6|Motor B6
kit.motorC6|Motor C6|Motor C6|Motor C6
kit.motorD12|Motor D12|Motor D12|Motor D12
kit.motorF15|Motor F15|Motor F15|Motor F15
kit.openFront|Open end|Ponta aberta|Extremo abierto
ws.tab|Workbench|Bancada|Taller
ws.new|New|Novo|Nuevo
ws.newTitle|Create a new rocket|Criar um foguete novo|Crear un cohete nuevo
ws.newLead|Pick up real materials, cut, fit and glue. The simulator follows every cut.|Pegue materiais de verdade, corte, encaixe e cole. O simulador acompanha cada corte.|Toma materiales reales, corta, encaja y pega. El simulador sigue cada corte.
ws.new.bottle|From a 2 L PET bottle|Com uma garrafa PET de 2 L|Con una botella PET de 2 L
ws.new.bottleHint|Water rocket, step by step|Foguete de água, passo a passo|Cohete de agua, paso a paso
ws.new.returnable|From a returnable 1.5 L bottle|Com uma retornável de 1,5 L|Con una retornable de 1,5 L
ws.new.returnableHint|Thick wall, up to 200 PSI|Parede grossa, até 200 PSI|Pared gruesa, hasta 200 PSI
ws.new.tube|From a paper tube|Com um tubo de papel|Con un tubo de papel
ws.new.tubeHint|Rocket with a commercial motor|Foguete com motor comercial|Cohete con motor comercial
ws.new.empty|Empty bench|Bancada vazia|Mesa vacía
ws.new.emptyHint|Start with any material|Comece com qualquer material|Empieza con cualquier material
ws.new.continue|Continue my rocket|Continuar meu foguete|Continuar mi cohete
ws.new.continueHint|Go back to the bench as you left it|Volte para a bancada como você deixou|Vuelve a la mesa como la dejaste
ws.new.editor|Technical editor|Editor técnico|Editor técnico
ws.new.editorHint|Nose and tube, everything by numbers|Bico e tubo, tudo por números|Punta y tubo, todo con números
ws.new.example|Or open a ready-made rocket|Ou abra um foguete pronto|O abre un cohete listo
ws.new.exampleOpen|Open|Abrir|Abrir
ws.myRocket|My rocket|Meu foguete|Mi cohete
ws.shelf|Materials|Materiais|Materiales
ws.search|Search materials|Buscar material|Buscar material
ws.noResults|No material with that name.|Nenhum material com esse nome.|Ningún material con ese nombre.
ws.group.bottles|Bottles|Garrafas|Botellas
ws.group.tubes|Tubes and cans|Tubos e latas|Tubos y latas
ws.group.noses|Noses|Bicos|Puntas
ws.group.fins|Fin sheets|Chapas para aletas|Láminas para aletas
ws.group.weights|Weights|Pesos|Pesos
ws.group.chutes|Parachutes|Paraquedas|Paracaídas
ws.group.fixing|Tape and glue|Fitas e colas|Cintas y pegamentos
ws.group.finish|Paint|Pintura|Pintura
ws.group.power|Power|Propulsão|Propulsión
ws.step.body|Body|Corpo|Cuerpo
ws.step.nose|Nose|Bico|Punta
ws.step.skirt|Skirt|Saia|Falda
ws.step.fins|Fins|Aletas|Aletas
ws.step.weight|Weight|Peso|Peso
ws.step.power|Power|Propulsão|Propulsión
ws.do.body|Pick up a bottle or a tube to be the body.|Pegue uma garrafa ou um tubo para ser o corpo.|Toma una botella o un tubo para el cuerpo.
ws.do.nose|Cut the top off another bottle and fit it on the front.|Corte o topo de outra garrafa e encaixe na frente.|Corta la parte de arriba de otra botella y encájala adelante.
ws.do.noseTube|Choose a nose and fit it on the front.|Escolha um bico e encaixe na frente.|Elige una punta y encájala adelante.
ws.do.skirt|Cut a ring from a bottle to cover the neck and hold the fins.|Corte um anel de garrafa para cobrir o gargalo e segurar as aletas.|Corta un anillo de botella para cubrir el cuello y sostener las aletas.
ws.do.fins|Choose a sheet, cut the fins and glue them.|Escolha uma chapa, recorte as aletas e cole.|Elige una lámina, recorta las aletas y pégalas.
ws.do.weight|Put weight in the nose until the rocket is stable.|Ponha peso no bico até o foguete ficar estável.|Pon peso en la punta hasta que el cohete sea estable.
ws.do.power|Fill it with water and pump, or fit a motor.|Encha de água e bombeie, ou coloque um motor.|Llénalo de agua y bombea, o coloca un motor.
ws.do.done|Your rocket is ready to fly.|Seu foguete está pronto para voar.|Tu cohete está listo para volar.
ws.letsGo|Let's do it|Vamos fazer|Vamos a hacerlo
ws.doForMe|Do it for me|Fazer para mim|Hazlo por mí
ws.noSkirt|Molded fins, no skirt|Aletas moldadas, sem saia|Aletas moldeadas, sin falda
ws.cutHere|Take a bottle to cut|Pegar garrafa para cortar|Tomar botella para cortar
ws.act.cut|Cut|Cortar|Cortar
ws.act.join|Join another bottle|Emendar outra garrafa|Empalmar otra botella
ws.act.flip|Flip|Virar|Girar
ws.act.front|Fit in front|Encaixar na frente|Encajar adelante
ws.act.back|Fit at the back|Encaixar atrás|Encajar atrás
ws.act.sides|Tape on the sides|Prender dos lados|Fijar a los lados
ws.act.takeOff|Take off|Soltar|Soltar
ws.act.capOn|Put cap on|Pôr tampa|Poner tapa
ws.act.capOff|Take cap off|Tirar tampa|Quitar tapa
ws.act.labelOff|Peel label|Tirar rótulo|Quitar etiqueta
ws.act.labelOn|Put label back|Pôr rótulo|Poner etiqueta
ws.act.makeFins|Make fins from it|Fazer aletas dela|Hacer aletas con ella
ws.act.copy|Get another one|Pegar outra igual|Tomar otra igual
ws.act.trash|Throw away|Jogar fora|Tirar
ws.act.unpaint|Remove paint|Tirar pintura|Quitar pintura
ws.act.editFins|Change shape|Mudar o recorte|Cambiar el corte
ws.act.balance|Balance for me|Equilibrar para mim|Equilibrar por mí
ws.act.pump|Pump|Bombear|Bombear
ws.act.release|Release air|Soltar o ar|Soltar aire
ws.act.motorSides|Motors on the sides|Motor nos lados|Motor a los lados
ws.act.done|Done|Pronto|Listo
ws.act.cancel|Cancel|Cancelar|Cancelar
ws.slide|How far it goes in|Quanto entra|Cuánto entra
ws.fins.count|Fins|Aletas|Aletas
ws.fins.offset|Distance from the tail end|Distância da ponta de trás|Distancia desde atrás
ws.sides.count|How many|Quantos|Cuántos
ws.weight.grams|Weight|Peso|Peso
ws.chute.size|Diameter|Diâmetro|Diámetro
ws.chute.long|Length|Comprimento|Largo
ws.power.water|Water|Água|Agua
ws.power.pressure|Pressure|Pressão|Presión
ws.power.delay|Parachute delay|Atraso do paraquedas|Retardo del paracaídas
ws.power.spliced|Join the bottles into one tank|Unir as garrafas em um tanque só|Unir las botellas en un solo tanque
ws.cut.title|Drag the orange line to where you want to cut|Arraste a linha laranja até onde quer cortar|Arrastra la línea naranja hasta donde quieres cortar
ws.cut.nose|For the nose|Para o bico|Para la punta
ws.cut.ring|For the skirt|Para a saia|Para la falda
ws.cut.base|Bottom off|Tirar o fundo|Quitar el fondo
ws.cut.half|In half|No meio|Por la mitad
ws.cut.tag|{a} cm and {b} cm|{a} cm e {b} cm|{a} cm y {b} cm
ws.paint.hint|Tap the part you want to paint.|Toque na peça que quer pintar.|Toca la pieza que quieres pintar.
ws.fix.hint|In use: {name}|Em uso: {name}|En uso: {name}
ws.gauge.mass|Weight|Peso|Peso
ws.gauge.length|Length|Tamanho|Largo
ws.gauge.range|Goes|Alcance|Alcance
ws.gauge.height|Height|Altura|Altura
ws.gauge.balance|Balance|Equilíbrio|Equilibrio
ws.stab.none|Add a body to see the balance|Ponha um corpo para ver o equilíbrio|Pon un cuerpo para ver el equilibrio
ws.stab.bad|Tumbles in the air|Vira no ar|Da vueltas en el aire
ws.stab.almost|Almost stable|Quase estável|Casi estable
ws.stab.good|Flies straight|Voa reto|Vuela recto
ws.stab.over|Turns into the wind|Vira para o vento|Gira hacia el viento
ws.view.test|String test|Teste do barbante|Prueba del cordel
ws.view.stand|Stand it up|Pôr de pé|Ponerlo de pie
ws.view.lay|Lay it down|Deitar|Acostarlo
ws.view.frame|See everything|Ver tudo|Ver todo
ws.view.sound|Sound|Som|Sonido
ws.launch|Launch|Lançar|Lanzar
ws.toEditor|Open in the technical editor|Abrir no editor técnico|Abrir en el editor técnico
ws.test.running|The wind is pushing. Watch the nose.|O vento está empurrando. Olhe o bico.|El viento empuja. Mira la punta.
ws.test.good|The nose turned into the wind: this rocket flies straight.|O bico virou para o vento: este foguete voa reto.|La punta giró hacia el viento: este cohete vuela recto.
ws.test.bad|The rocket turned around. Put more weight in the nose or make bigger fins.|O foguete virou. Ponha mais peso no bico ou aletas maiores.|El cohete se dio vuelta. Pon más peso en la punta o aletas más grandes.
ws.issue.body|Pick up a body first.|Pegue um corpo primeiro.|Toma un cuerpo primero.
ws.issue.power|Choose what pushes the rocket: water, vinegar or a motor.|Escolha o que empurra o foguete: água, vinagre ou motor.|Elige qué empuja al cohete: agua, vinagre o motor.
ws.issue.bottle|Water needs a whole bottle, uncut, with the mouth toward the tail.|A água precisa de uma garrafa inteira, sem corte, com a boca para trás.|El agua necesita una botella entera, sin cortes, con la boca hacia atrás.
ws.issue.motorTube|The motor needs an open tube at the tail.|O motor precisa de um tubo aberto na parte de trás.|El motor necesita un tubo abierto atrás.
ws.issue.motorFit|This motor does not fit in the tube. Choose a thinner one.|Esse motor não cabe no tubo. Escolha um mais fino.|Ese motor no cabe en el tubo. Elige uno más fino.
ws.cutter.title|Cut the fins|Recortar as aletas|Recortar las aletas
ws.cutter.hint|Pick a shape or drag the dots. Tap a line to add a dot.|Escolha uma forma ou arraste os pontos. Toque em uma linha para criar um ponto.|Elige una forma o arrastra los puntos. Toca una línea para crear un punto.
ws.cutter.free|Draw freehand|Desenhar à mão|Dibujar a mano
ws.cutter.freeHint|Draw the fin with one stroke, starting and ending on the body.|Desenhe a aleta em um traço só, começando e terminando no corpo.|Dibuja la aleta de un solo trazo, empezando y terminando en el cuerpo.
ws.cutter.root|Along the body|Junto ao corpo|Junto al cuerpo
ws.cutter.span|Sticks out|Para fora|Hacia afuera
ws.cutter.mold|Follow the curve of the body (no skirt)|Moldar à curva do corpo (sem saia)|Seguir la curva del cuerpo (sin falda)
ws.cutter.ok|Cut and glue|Recortar e colar|Recortar y pegar
ws.cutter.result|{g} g in total|{g} g no total|{g} g en total
ws.cutter.body|body of the rocket|corpo do foguete|cuerpo del cohete
ws.fin.classic|Classic|Clássica|Clásica
ws.fin.swept|Swept|Inclinada|Inclinada
ws.fin.delta|Triangle|Triângulo|Triángulo
ws.fin.square|Square|Quadrada|Cuadrada
ws.fin.shark|Shark|Tubarão|Tiburón
ws.fin.ellipse|Half round|Meia-lua|Media luna
ws.fin.arrow|Arrow|Flecha|Flecha
ws.fin.clipped|Clipped|Cortada|Recortada
ws.fin.rounded|Rounded|Arredondada|Redondeada
ws.toast.balanced|Balanced with {g} g in the nose.|Equilibrado com {g} g no bico.|Equilibrado con {g} g en la punta.
ws.toast.cannotBalance|Weight alone does not balance it. Try bigger fins.|Só peso não equilibra. Tente aletas maiores.|Solo con peso no se equilibra. Prueba aletas más grandes.
ws.toast.noCut|This one cannot be cut.|Essa peça não dá para cortar.|Esta pieza no se puede cortar.
ws.toast.needBody|Pick up a body first, then glue this on it.|Pegue um corpo primeiro, depois cole isto nele.|Toma un cuerpo primero y luego pega esto.
ws.toast.no3d|The workbench needs 3D graphics (WebGL), and this browser has them off.|A bancada precisa de gráficos 3D (WebGL), e neste navegador eles estão desligados.|El taller necesita gráficos 3D (WebGL), y en este navegador están apagados.
ws.toast.openedInEditor|Everything you built is here, with real sizes and weights.|Tudo o que você montou está aqui, com medidas e pesos reais.|Todo lo que armaste está aquí, con medidas y pesos reales.
ws.approx|Typical sizes and weights; weigh your parts before a real launch.|Medidas e pesos típicos; pese suas peças antes de um lançamento real.|Medidas y pesos típicos; pesa tus piezas antes de un lanzamiento real.
`;

export const WORKSHOP = { en: {}, pt: {}, es: {} };
for (const line of TABLE.trim().split('\n')) {
  const [key, en, pt, es] = line.split('|');
  WORKSHOP.en[key] = en; WORKSHOP.pt[key] = pt; WORKSHOP.es[key] = es;
}
